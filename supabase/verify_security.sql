-- =====================================================================
-- AxoPay · Verificación de Seguridad en Supabase (solo lectura)
-- Ejecuta en SQL Editor para auditar que todas las filas devuelvan PASS.
-- =====================================================================

with checks as (
  -- 1. RLS activado en las 3 tablas
  select
    'RLS habilitado en admins, axopay_user_state y axopay_audit_log' as control,
    case
      when (
        select count(*)
        from pg_class c
        join pg_namespace n on n.oid = c.relnamespace
        where n.nspname = 'public'
          and c.relname in ('admins', 'axopay_user_state', 'axopay_audit_log')
          and c.relrowsecurity = true
      ) = 3 then 'PASS'
      else 'FAIL'
    end as estado

  union all

  -- 2. Sin privilegios para anon o public en las 3 tablas
  select
    'REVOKE completo para public y anon en tablas sensibles' as control,
    case
      when not exists (
        select 1
        from information_schema.role_table_grants g
        where g.table_schema = 'public'
          and g.table_name in ('admins', 'axopay_user_state', 'axopay_audit_log')
          and g.grantee in ('PUBLIC', 'anon')
      ) then 'PASS'
      else 'FAIL'
    end as estado

  union all

  -- 3. es_admin() configurada como SECURITY DEFINER con search_path = public y bloqueada para anon/public
  select
    'Funcion es_admin() SECURITY DEFINER + search_path=public + sin anon' as control,
    case
      when exists (
        select 1
        from pg_proc p
        join pg_namespace n on n.oid = p.pronamespace
        where n.nspname = 'public'
          and p.proname = 'es_admin'
          and p.prosecdef = true
          and 'search_path=public' = any(p.proconfig)
      )
      and not has_function_privilege('anon', 'public.es_admin()', 'EXECUTE')
      and has_function_privilege('authenticated', 'public.es_admin()', 'EXECUTE')
      then 'PASS'
      else 'FAIL'
    end as estado

  union all

  -- 4. Ninguna política permisiva "using (true)" / "with check (true)"
  select
    'Sin politicas RLS permisivas using(true)' as control,
    case
      when not exists (
        select 1
        from pg_policies
        where schemaname = 'public'
          and tablename in ('admins', 'axopay_user_state', 'axopay_audit_log')
          and (
            coalesce(qual, '') in ('true', '(true)')
            or coalesce(with_check, '') in ('true', '(true)')
          )
      ) then 'PASS'
      else 'FAIL'
    end as estado

  union all

  -- 5. Políticas de axopay_user_state exigen public.es_admin()
  select
    'Todas las politicas de axopay_user_state validan es_admin()' as control,
    case
      when (
        select count(*)
        from pg_policies
        where schemaname = 'public'
          and tablename = 'axopay_user_state'
          and (
            coalesce(qual, '') ilike '%es_admin%'
            or coalesce(with_check, '') ilike '%es_admin%'
          )
      ) >= 4 then 'PASS'
      else 'FAIL'
    end as estado

  union all

  -- 6. Constraints CHECK de tipo objeto y tamaño máximo activos
  select
    'Constraints CHECK de objeto JSONB y limite 512KB activos' as control,
    case
      when (
        select count(*)
        from pg_constraint con
        join pg_class rel on rel.oid = con.conrelid
        join pg_namespace n on n.oid = rel.relnamespace
        where n.nspname = 'public'
          and rel.relname = 'axopay_user_state'
          and con.conname in ('axopay_state_is_object', 'axopay_state_size_limit')
          and con.contype = 'c'
      ) = 2 then 'PASS'
      else 'FAIL'
    end as estado

  union all

  -- 7. Triggers de tiempo de servidor y auditoría activos
  select
    'Triggers de updated_at servidor y auditoria activos' as control,
    case
      when (
        select count(*)
        from pg_trigger t
        join pg_class rel on rel.oid = t.tgrelid
        join pg_namespace n on n.oid = rel.relnamespace
        where n.nspname = 'public'
          and rel.relname = 'axopay_user_state'
          and not t.tgisinternal
          and t.tgname in ('trg_axopay_server_time', 'trg_axopay_audit')
      ) = 2 then 'PASS'
      else 'FAIL'
    end as estado

  union all

  -- 8. Existe al menos 1 administrador autorizado
  select
    'Al menos 1 usuario registrado en public.admins' as control,
    case
      when (select count(*) from public.admins) >= 1 then 'PASS'
      else 'FAIL'
    end as estado
)
select control, estado
from checks;
