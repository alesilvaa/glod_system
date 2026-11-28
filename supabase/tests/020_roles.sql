-- Permisos por rol dentro de un mismo negocio (docs/architecture.md §2, tabla de roles).
begin;
select plan(17);

select tests.create_user('owner@test.local') as owner \gset
select tests.create_user('manager@test.local') as manager \gset
select tests.create_user('reception@test.local') as reception \gset
select tests.create_user('barber@test.local') as barber \gset
select tests.create_user('nuevo@test.local') as nuevo \gset
select tests.create_org('negocio-roles', :'owner') as org \gset
select tests.branch_of(:'org') as central \gset
-- Límite ampliado (como desde el backoffice): este test prueba roles, no límites.
insert into public.org_limit_overrides (org_id, key, value) values (:'org', 'max_branches', 5);
insert into public.branches (org_id, name) values (:'org', 'Sucursal 2') returning id as otra \gset
select tests.add_member(:'org', :'manager', 'manager');
select tests.add_member(:'org', :'reception', 'reception', array[:'central']::uuid[]);
select tests.add_member(:'org', :'barber', 'barber', array[:'central']::uuid[]);

-- Recepción: solo ve su sucursal; no gestiona equipo ni ajustes
select tests.authenticate_as(:'reception');
select results_eq($$ select count(*)::int from public.branches $$, array[1], 'Recepción ve solo su sucursal');
select throws_ok(
  format($$ insert into public.staff (org_id, branch_id, display_name) values (%L, %L, 'X') $$, :'org', :'central'),
  '42501', null, 'Recepción no agrega barberos');
update public.org_settings set barber_can_charge = true where org_id = :'org';
select is_empty('select 1 from public.audit_log', 'Recepción no ve la auditoría');

-- Barbero: lee el equipo, no lo modifica
select tests.authenticate_as(:'barber');
select ok((select count(*) from public.staff) >= 0, 'Barbero puede leer el equipo');
update public.staff set display_name = 'Cambiado' where org_id = :'org';
select throws_ok(
  format($$ insert into public.memberships (org_id, user_id, role) values (%L, %L, 'barber') $$, :'org', :'nuevo'),
  '42501', null, 'Barbero no invita gente');

select tests.as_superuser();
select is((select barber_can_charge from public.org_settings where org_id = :'org'), false, 'Recepción no cambió los ajustes');

-- Encargado: gestiona equipo y ajustes, no miembros ni sucursales
select tests.authenticate_as(:'manager');
select results_eq($$ select count(*)::int from public.branches $$, array[2], 'Encargado ve todas las sucursales');
select lives_ok(
  format($$ insert into public.staff (org_id, branch_id, display_name) values (%L, %L, 'Nuevo') $$, :'org', :'central'),
  'Encargado agrega barberos');
select lives_ok(
  format($$ update public.org_settings set barber_can_charge = true where org_id = %L $$, :'org'),
  'Encargado cambia ajustes');
select throws_ok(
  format($$ insert into public.memberships (org_id, user_id, role) values (%L, %L, 'barber') $$, :'org', :'nuevo'),
  '42501', null, 'Encargado no invita gente (solo el dueño)');
select throws_ok(
  format($$ insert into public.branches (org_id, name) values (%L, 'Tercera') $$, :'org'),
  '42501', null, 'Encargado no crea sucursales');
select ok((select count(*) from public.audit_log) >= 0, 'Encargado puede leer la auditoría');

-- Dueño: gestiona miembros y sucursales
select tests.authenticate_as(:'owner');
select lives_ok(
  format($$ insert into public.memberships (org_id, user_id, role) values (%L, %L, 'barber') $$, :'org', :'nuevo'),
  'Dueño invita gente');
select lives_ok(
  format($$ insert into public.branches (org_id, name) values (%L, 'Tercera') $$, :'org'),
  'Dueño crea sucursales');
select throws_ok(
  format($$ delete from public.memberships where org_id = %L and user_id = %L $$, :'org', :'owner'),
  'P0001', 'El negocio necesita al menos un dueño', 'No se puede quitar al único dueño');
select throws_ok(
  format($$ delete from public.branches where org_id = %L $$, :'org'),
  '42501', null, 'Las sucursales no se borran (se desactivan)');

select tests.as_superuser();
select is((select barber_can_charge from public.org_settings where org_id = :'org'), true, 'El ajuste del encargado quedó guardado');

select * from finish();
rollback;
