-- Indicadores del menú: cuentan bien y no muestran nada de otro negocio.
begin;
select plan(6);

select tests.create_user('nc-owner@test.local') as owner \gset
select tests.create_user('nc-otro@test.local') as otro \gset
select tests.create_org('nc-negocio', :'owner') as org \gset
select tests.branch_of(:'org') as branch \gset
insert into public.staff (org_id, branch_id, display_name) values (:'org', :'branch', 'Ana') returning id as ana \gset

select tests.authenticate_as(:'owner');
select is(public.get_nav_counts(:'branch'), '{"waiting":0,"to_charge":0,"cash_open":false}'::jsonb, 'Sin movimiento: todo en cero');
select public.create_visit(:'branch', 'Uno');
select public.create_visit(:'branch', 'Dos');
select (public.create_visit(:'branch', 'Tres') ->> 'id') as v3 \gset
select public.open_cash(:'branch', 0);
select tests.as_superuser();
update public.visits set status = 'pending_payment' where id = :'v3';
select tests.authenticate_as(:'owner');
select is((public.get_nav_counts(:'branch') ->> 'waiting')::int, 2, 'Cuenta los que esperan');
select is((public.get_nav_counts(:'branch') ->> 'to_charge')::int, 1, 'Y los que falta cobrar');
select is((public.get_nav_counts(:'branch') ->> 'cash_open')::boolean, true, 'Y si la caja está abierta');

select tests.authenticate_as(:'otro');
select is(public.get_nav_counts(:'branch'), '{"waiting":0,"to_charge":0,"cash_open":false}'::jsonb, 'Otro negocio no ve nada');
select tests.as_anon();
select throws_ok(format($$ select public.get_nav_counts(%L) $$, :'branch'), '42501', null, 'Sin sesión no se puede preguntar');

select * from finish();
rollback;
