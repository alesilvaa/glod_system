-- Funciones auxiliares de permisos y del plan: solo para usuarios con sesión.
--
-- Son SECURITY DEFINER y las usan las políticas RLS (todas `to authenticated`) y las RPC.
-- Por el privilegio por defecto, un visitante sin sesión podía llamarlas y, con el id de un
-- negocio, saber su plan, sus módulos, sus límites o el estado de su suscripción
-- (aviso `anon_security_definer_function_executable` de Supabase).
-- Las páginas públicas no las necesitan: usan RPC propias (get_public_branch, get_display_state,
-- get_visit_status, cancel_visit_by_token, slug_available), que corren como su dueño.

do $$
declare
  f regprocedure;
begin
  for f in
    select p.oid::regprocedure
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname in ('can_access_branch', 'has_module', 'has_role', 'is_member', 'member_role',
                        'org_can_write', 'org_limit', 'subscription_status')
  loop
    execute format('revoke all on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated, service_role', f);
  end loop;
end $$;
