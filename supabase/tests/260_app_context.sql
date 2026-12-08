-- Contexto de la app en una consulta: solo lo propio; nada de otros negocios.
begin;
select plan(6);

select tests.create_user('ac-owner@test.local') as owner \gset
select tests.create_user('ac-barber@test.local') as barber \gset
select tests.create_user('ac-otro@test.local') as otro \gset
select tests.create_org('ac-negocio', :'owner') as org \gset
select tests.create_org('ac-otro', :'otro') as org_otro \gset
select tests.branch_of(:'org') as branch \gset
select tests.branch_of(:'org_otro') as branch_otro \gset
select tests.add_member(:'org', :'barber', 'barber', array[:'branch']::uuid[]);
insert into public.staff (org_id, branch_id, user_id, display_name) values (:'org', :'branch', :'barber', 'Ana') returning id as ana \gset

select tests.authenticate_as(:'barber');
select public.get_app_context(:'org', :'branch') as ctx \gset
select is(jsonb_array_length(:'ctx'::jsonb -> 'access'), 1, 'Ve solo su negocio');
select is(:'ctx'::jsonb -> 'access' -> 0 ->> 'role', 'barber', 'Con su rol');
select is(:'ctx'::jsonb ->> 'staff_id', :'ana', 'Y el barbero vinculado en esa sucursal');
select ok(:'ctx'::jsonb -> 'entitlements' ? 'modules', 'Trae las funciones del plan');

select public.get_app_context(:'org_otro', :'branch_otro') as ajeno \gset
select ok((:'ajeno'::jsonb -> 'entitlements') = 'null'::jsonb and (:'ajeno'::jsonb -> 'settings') = 'null'::jsonb,
  'De otro negocio no trae funciones ni ajustes');
select tests.as_anon();
select throws_ok(format($$ select public.get_app_context(%L, %L) $$, :'org', :'branch'), '42501', null, 'Sin sesión no hay contexto');

select * from finish();
rollback;
