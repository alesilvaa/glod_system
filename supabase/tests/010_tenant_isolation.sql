-- Aislamiento entre negocios: un usuario de A no lee, inserta ni modifica nada de B.
begin;
select plan(21);

select tests.create_user('a@test.local') as a \gset
select tests.create_user('b@test.local') as b \gset
select tests.create_org('negocio-a', :'a') as org_a \gset
select tests.create_org('negocio-b', :'b') as org_b \gset
select tests.branch_of(:'org_b') as branch_b \gset
insert into public.staff (org_id, branch_id, display_name) values (:'org_b', :'branch_b', 'Barbero B');
select private.audit(:'org_b', 'test', 'organizations', :'org_b');

select tests.authenticate_as(:'a');

-- Lectura: solo ve lo suyo
select results_eq($$ select count(*)::int from public.organizations $$, array[1], 'A ve solo su negocio');
select is_empty(format('select 1 from public.organizations where id = %L', :'org_b'), 'A no ve el negocio B');
select is_empty(format('select 1 from public.branches where org_id = %L', :'org_b'), 'A no ve sucursales de B');
select is_empty(format('select 1 from public.memberships where org_id = %L', :'org_b'), 'A no ve miembros de B');
select is_empty(format('select 1 from public.staff where org_id = %L', :'org_b'), 'A no ve el equipo de B');
select is_empty(format('select 1 from public.org_settings where org_id = %L', :'org_b'), 'A no ve ajustes de B');
select is_empty(format('select 1 from public.subscriptions where org_id = %L', :'org_b'), 'A no ve la suscripción de B');
select is_empty(format('select 1 from public.org_modules where org_id = %L', :'org_b'), 'A no ve módulos de B');
select is_empty(format('select 1 from public.audit_log where org_id = %L', :'org_b'), 'A no ve la auditoría de B');
select throws_ok('select * from public.domain_events', '42501', null, 'domain_events no es accesible desde la API');

-- Escritura: no puede insertar en B
select throws_ok(
  format($$ insert into public.branches (org_id, name) values (%L, 'Intrusa') $$, :'org_b'),
  '42501', null, 'A no crea sucursales en B');
select throws_ok(
  format($$ insert into public.staff (org_id, branch_id, display_name) values (%L, %L, 'Intruso') $$, :'org_b', :'branch_b'),
  '42501', null, 'A no agrega barberos a B');
select throws_ok(
  format($$ insert into public.memberships (org_id, user_id, role) values (%L, %L, 'owner') $$, :'org_b', :'a'),
  '42501', null, 'A no se agrega como dueño de B');

-- Escritura: no puede modificar B (RLS filtra: 0 filas afectadas)
update public.organizations set name = 'Hackeado' where id = :'org_b';
update public.branches set name = 'Hackeada' where org_id = :'org_b';
update public.staff set display_name = 'Hackeado' where org_id = :'org_b';
update public.org_settings set barber_can_charge = false where org_id = :'org_b';
select throws_ok(format($$ delete from public.memberships where org_id = %L $$, :'org_b'), '42501', null, 'A no borra miembros de B');

select tests.as_superuser();
select is((select name from public.organizations where id = :'org_b'), 'Negocio B', 'El nombre de B no cambió');
select is((select name from public.branches where org_id = :'org_b'), 'Casa Central', 'La sucursal de B no cambió');
select is((select display_name from public.staff where org_id = :'org_b'), 'Barbero B', 'El equipo de B no cambió');
select is((select barber_can_charge from public.org_settings where org_id = :'org_b'), true, 'Los ajustes de B no cambiaron');
select is((select count(*)::int from public.memberships where org_id = :'org_b'), 1, 'Los miembros de B siguen');

-- RPC: no puede pedir entitlements de B
select tests.authenticate_as(:'a');
select throws_ok(format('select public.get_entitlements(%L)', :'org_b'), '42501', null, 'A no lee entitlements de B');

-- Anónimo: no ve nada
select tests.as_anon();
select is_empty('select 1 from public.organizations', 'Anónimo no ve negocios');

select * from finish();
rollback;
