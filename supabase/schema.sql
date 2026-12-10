-- Ejecuta este SQL en el SQL Editor de tu proyecto gratuito en Supabase

create table if not exists public.axopay_user_state (
  user_id uuid primary key references auth.users (id) on delete cascade,
  state jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.axopay_user_state enable row level security;

drop policy if exists "Leer estado propio" on public.axopay_user_state;
create policy "Leer estado propio"
  on public.axopay_user_state
  for select
  using (auth.uid() = user_id);

drop policy if exists "Insertar estado propio" on public.axopay_user_state;
create policy "Insertar estado propio"
  on public.axopay_user_state
  for insert
  with check (auth.uid() = user_id);

drop policy if exists "Actualizar estado propio" on public.axopay_user_state;
create policy "Actualizar estado propio"
  on public.axopay_user_state
  for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Habilitar sincronización en tiempo real entre iPhone y PC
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
