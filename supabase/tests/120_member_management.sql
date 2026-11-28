-- Gestión de miembros: ficha, sucursales, vínculo con barbero y salir de un negocio.
begin;
select plan(13);

select tests.create_user('mm-owner@test.local') as owner \gset
select tests.create_user('mm-manager@test.local') as manager \gset
select tests.create_user('mm-barber@test.local') as barber \gset
select tests.create_user('mm-otro@test.local') as otro \gset
select tests.create_org('mm-negocio', :'owner', 'active', 'pro') as org \gset
update public.subscriptions set current_period_end = now() + interval '20 days' where org_id = :'org';
select tests.branch_of(:'org') as branch \gset
select tests.add_member(:'org', :'manager', 'manager');
select tests.add_member(:'org', :'barber', 'barber', array[:'branch']::uuid[]);
insert into public.staff (org_id, branch_id, display_name) values (:'org', :'branch', 'Ana') returning id as ana \gset
insert into public.staff (org_id, branch_id, display_name) values (:'org', :'branch', 'Beto') returning id as beto \gset
select id as m_barber from public.memberships where org_id = :'org' and user_id = :'barber' \gset

-- Ficha
select tests.authenticate_as(:'manager');
select ok((select bool_and(x ? 'member_since' and x ? 'last_sign_in_at') from jsonb_array_elements(public.list_members(:'org')) x),
  'La ficha trae desde cuándo está y su último ingreso');

-- Vincular barbero
select lives_ok(format($$ select public.link_member_staff(%L, %L) $$, :'m_barber', :'ana'), 'El encargado vincula a la persona con su barbero');
select is((select user_id from public.staff where id = :'ana'), :'barber'::uuid, 'Ana queda con usuario');
select lives_ok(format($$ select public.link_member_staff(%L, %L) $$, :'m_barber', :'beto'), 'Cambiar el vínculo a otro barbero');
select is((select user_id from public.staff where id = :'ana'), null, 'El vínculo anterior se suelta');
select is((select user_id from public.staff where id = :'beto'), :'barber'::uuid, 'Y queda con Beto');
select lives_ok(format($$ select public.link_member_staff(%L, null) $$, :'m_barber'), 'Desvincular');
select is((select count(*)::int from public.staff where org_id = :'org' and user_id = :'barber'), 0, 'Sin barbero vinculado');
select tests.authenticate_as(:'barber');
select throws_ok(format($$ select public.link_member_staff(%L, %L) $$, :'m_barber', :'ana'), '42501', null, 'El barbero no se vincula solo');

-- Sucursales de acceso (change_member_role)
select tests.as_superuser();
insert into public.org_limit_overrides (org_id, key, value) values (:'org', 'max_branches', 3);
insert into public.branches (org_id, name) values (:'org', 'Segunda') returning id as b2 \gset
select tests.authenticate_as(:'owner');
select lives_ok(format($$ select public.change_member_role(%L, 'barber', array[%L, %L]::uuid[]) $$, :'m_barber', :'branch', :'b2'),
  'El dueño le da acceso a dos sucursales');
select is((select cardinality(branch_ids) from public.memberships where id = :'m_barber'), 2, 'Queda con las dos');

-- Salir de un negocio
select tests.authenticate_as(:'barber');
select lives_ok(format($$ select public.leave_org(%L) $$, :'org'), 'Un miembro puede salir del negocio');
select tests.authenticate_as(:'owner');
select throws_ok(format($$ select public.leave_org(%L) $$, :'org'), 'P0001', 'El negocio necesita al menos un dueño', 'El único dueño no puede salir');

select * from finish();
rollback;
