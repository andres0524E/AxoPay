-- =====================================================================
-- AxoPay · Migración 001: Esquema, RLS, es_admin() y Auditoría Inmutable
-- Idempotente y libre de PII. Ejecutar en Supabase SQL Editor -> Run.
-- =====================================================================

create extension if not exists pgcrypto;

-- 1. Tabla operativa de estado financiero por usuario
create table if not exists public.axopay_user_state (
  user_id uuid primary key references auth.users (id) on delete cascade,
  state jsonb not null,
  updated_at timestamptz not null default now()
);

-- 2. Tabla de administradores autorizados (solo lectura propia; sin escritura desde cliente)
create table if not exists public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.admins enable row level security;

revoke all on table public.admins from public, anon, authenticated;
grant select on table public.admins to authenticated;

drop policy if exists "Ver propio registro admin" on public.admins;
create policy "Ver propio registro admin"
  on public.admins
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

-- 3. Función SECURITY DEFINER para validar si el usuario autenticado es admin
create or replace function public.es_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.admins a
    where a.user_id = (select auth.uid())
  );
$$;

revoke all on function public.es_admin() from public, anon;
grant execute on function public.es_admin() to authenticated;

-- 4. Endurecer privilegios, restricciones y RLS en public.axopay_user_state
revoke all on table public.axopay_user_state from public, anon;
grant usage on schema public to authenticated;
grant select, insert, update, delete on table public.axopay_user_state to authenticated;

alter table public.axopay_user_state enable row level security;

alter table public.axopay_user_state
  drop constraint if exists axopay_state_is_object,
  drop constraint if exists axopay_state_size_limit;

alter table public.axopay_user_state
  add constraint axopay_state_is_object check (jsonb_typeof(state) = 'object'),
  add constraint axopay_state_size_limit check (octet_length(state::text) <= 524288);

drop policy if exists "Leer estado propio" on public.axopay_user_state;
create policy "Leer estado propio"
  on public.axopay_user_state
  for select
  to authenticated
  using ((select auth.uid()) = user_id and public.es_admin());

drop policy if exists "Insertar estado propio" on public.axopay_user_state;
create policy "Insertar estado propio"
  on public.axopay_user_state
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id and public.es_admin());

drop policy if exists "Actualizar estado propio" on public.axopay_user_state;
create policy "Actualizar estado propio"
  on public.axopay_user_state
  for update
  to authenticated
  using ((select auth.uid()) = user_id and public.es_admin())
  with check ((select auth.uid()) = user_id and public.es_admin());

drop policy if exists "Eliminar estado propio" on public.axopay_user_state;
create policy "Eliminar estado propio"
  on public.axopay_user_state
  for delete
  to authenticated
  using ((select auth.uid()) = user_id and public.es_admin());

-- 5. Marca de tiempo oficial del servidor en cada INSERT / UPDATE
create or replace function public.axopay_stamp_server_time()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists trg_axopay_server_time on public.axopay_user_state;
create trigger trg_axopay_server_time
  before insert or update on public.axopay_user_state
  for each row execute function public.axopay_stamp_server_time();

-- 6. Bitácora de auditoría inmutable ante INSERT / UPDATE / DELETE
create table if not exists public.axopay_audit_log (
  id bigint generated always as identity primary key,
  actor_user_id uuid,
  action text not null check (action in ('INSERT', 'UPDATE', 'DELETE')),
  previous_state jsonb,
  new_state jsonb,
  created_at timestamptz not null default now()
);

alter table public.axopay_audit_log enable row level security;

revoke all on table public.axopay_audit_log from public, anon, authenticated;
grant select on table public.axopay_audit_log to authenticated;

drop policy if exists "Solo admin lee auditoria" on public.axopay_audit_log;
create policy "Solo admin lee auditoria"
  on public.axopay_audit_log
  for select
  to authenticated
  using (public.es_admin());

create or replace function public.axopay_record_audit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if (tg_op = 'INSERT') then
    insert into public.axopay_audit_log (actor_user_id, action, previous_state, new_state)
    values ((select auth.uid()), 'INSERT', null, new.state);
    return new;
  elsif (tg_op = 'UPDATE') then
    insert into public.axopay_audit_log (actor_user_id, action, previous_state, new_state)
    values ((select auth.uid()), 'UPDATE', old.state, new.state);
    return new;
  elsif (tg_op = 'DELETE') then
    insert into public.axopay_audit_log (actor_user_id, action, previous_state, new_state)
    values ((select auth.uid()), 'DELETE', old.state, null);
    return old;
  end if;
  return null;
end;
$$;

drop trigger if exists trg_axopay_audit on public.axopay_user_state;
create trigger trg_axopay_audit
  after insert or update or delete on public.axopay_user_state
  for each row execute function public.axopay_record_audit();

-- 7. Habilitar publicación Realtime para sincronización entre dispositivos
do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'axopay_user_state'
  ) then
    alter publication supabase_realtime add table public.axopay_user_state;
  end if;
end
$$;

-- =====================================================================
-- PASO MANUAL (ejecutar una vez sustituyendo el UUID de tu usuario en Authentication -> Users):
--
--   insert into public.admins (user_id)
--   values ('00000000-0000-0000-0000-000000000000')
--   on conflict (user_id) do nothing;
--
-- OPCIONAL (cuando hayas activado 2FA TOTP en la app y quieras exigir aal2 en servidor):
--   drop policy if exists "Exigir MFA aal2 en axopay_user_state" on public.axopay_user_state;
--   create policy "Exigir MFA aal2 en axopay_user_state"
--     on public.axopay_user_state
--     as restrictive
--     for all
--     to authenticated
--     using ((select auth.jwt()->>'aal') = 'aal2');
-- =====================================================================
