-- Sin sesión no se pueden llamar las funciones internas de permisos y del plan;
-- las RPC de las páginas públicas siguen abiertas.
begin;
select plan(5);

select is(
  (select count(*)::int from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public'
     and p.proname in ('can_access_branch', 'has_module', 'has_role', 'is_member', 'member_role',
                       'org_can_write', 'org_limit', 'subscription_status')
     and has_function_privilege('anon', p.oid, 'execute')),
  0, 'anon no ejecuta ninguna función interna');

select is(
  (select count(*)::int from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public'
     and p.proname in ('can_access_branch', 'has_module', 'has_role', 'is_member', 'member_role',
                       'org_can_write', 'org_limit', 'subscription_status')
     and not has_function_privilege('authenticated', p.oid, 'execute')),
  0, 'los usuarios con sesión las siguen usando (políticas RLS y RPC)');

select ok(
  (select bool_and(has_function_privilege('anon', p.oid, 'execute'))
   from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public'
     and p.proname in ('get_public_branch', 'get_display_state', 'get_visit_status', 'cancel_visit_by_token', 'slug_available')),
  'las RPC de las páginas públicas siguen abiertas');

set local role anon;
select throws_ok($$ select public.subscription_status(gen_random_uuid()) $$, '42501', null, 'anon no consulta el estado de un negocio');
select throws_ok($$ select public.has_module(gen_random_uuid(), 'goals') $$, '42501', null, 'anon no consulta los módulos de un negocio');
reset role;

select * from finish();
rollback;
