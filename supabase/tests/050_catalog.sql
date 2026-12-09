-- Catálogo: aislamiento, permisos por rol, stock solo por RPC, fotos por negocio, comisiones opcionales.
begin;
select plan(30);

select tests.create_user('cat-owner@test.local') as owner \gset
select tests.create_user('cat-manager@test.local') as manager \gset
select tests.create_user('cat-reception@test.local') as reception \gset
select tests.create_user('cat-barber@test.local') as barber \gset
select tests.create_user('cat-otro@test.local') as otro \gset
select tests.create_org('cat-negocio', :'owner') as org \gset
select tests.create_org('cat-otro', :'otro') as org_otro \gset
select tests.branch_of(:'org') as branch \gset
select tests.branch_of(:'org_otro') as branch_otro \gset
select tests.add_member(:'org', :'manager', 'manager');
select tests.add_member(:'org', :'reception', 'reception', array[:'branch']::uuid[]);
select tests.add_member(:'org', :'barber', 'barber', array[:'branch']::uuid[]);

insert into public.services (org_id, name, price_gs) values (:'org', 'Corte', 50000);
insert into public.services (org_id, name, price_gs) values (:'org_otro', 'Corte ajeno', 40000);
insert into public.products (id, org_id, name, price_gs) values (gen_random_uuid(), :'org', 'Pomada', 45000) returning id as pomada \gset
insert into public.products (org_id, name, price_gs, track_stock) values (:'org', 'Gift card', 100000, false) returning id as sin_stock \gset
insert into public.products (org_id, name, price_gs) values (:'org_otro', 'Pomada ajena', 45000) returning id as pomada_otro \gset

-- Comisiones: por defecto el negocio no las usa
select is((select commission_mode::text from public.org_settings where org_id = :'org'), 'none', 'Comisiones apagadas por defecto');

-- Aislamiento
select tests.authenticate_as(:'owner');
select results_eq($$ select name from public.services $$, array['Corte'], 'Ve solo sus servicios');
select is_empty(format('select 1 from public.products where org_id = %L', :'org_otro'), 'No ve productos de otro negocio');
select throws_ok(
  format($$ insert into public.services (org_id, name, price_gs) values (%L, 'Intruso', 1) $$, :'org_otro'),
  '42501', null, 'No crea servicios en otro negocio');
select throws_ok(
  format($$ select public.adjust_stock(%L, %L, 'purchase', 5) $$, :'branch_otro', :'pomada_otro'),
  '42501', null, 'No ajusta stock de otro negocio');
select throws_ok(
  format($$ select public.adjust_stock(%L, %L, 'purchase', 5) $$, :'branch', :'pomada_otro'),
  'P0001', null, 'No mezcla un producto ajeno en su sucursal');

-- Permisos por rol
select tests.authenticate_as(:'barber');
select results_eq($$ select count(*)::int from public.services $$, array[1], 'Barbero lee los servicios');
select throws_ok(
  format($$ insert into public.services (org_id, name, price_gs) values (%L, 'X', 1) $$, :'org'),
  '42501', null, 'Barbero no crea servicios');

select tests.authenticate_as(:'reception');
select throws_ok(
  format($$ insert into public.products (org_id, name, price_gs) values (%L, 'X', 1) $$, :'org'),
  '42501', null, 'Recepción no crea productos');
update public.services set price_gs = 1 where org_id = :'org';
select throws_ok(
  format($$ select public.adjust_stock(%L, %L, 'purchase', 5) $$, :'branch', :'pomada'),
  '42501', null, 'Recepción no ajusta stock');

select tests.authenticate_as(:'manager');
select is((select price_gs from public.services where org_id = :'org'), 50000::bigint, 'Recepción no cambió precios');
select throws_ok(
  format($$ insert into public.services (org_id, name, price_gs, duration_min) values (%L, 'Barba', 30000, 20) $$, :'org'),
  '42501', null, 'El encargado no crea servicios (los precios son del dueño)');
update public.services set price_gs = 1 where org_id = :'org';

select tests.authenticate_as(:'owner');
select is((select price_gs from public.services where org_id = :'org' and name <> 'Barba' limit 1), 50000::bigint, 'El encargado no cambió precios');
select lives_ok(
  format($$ insert into public.services (org_id, name, price_gs, duration_min) values (%L, 'Barba', 30000, 20) $$, :'org'),
  'El dueño crea servicios');
select throws_ok(
  format($$ insert into public.services (org_id, name, price_gs) values (%L, 'barba', 1) $$, :'org'),
  '23505', null, 'No repite nombres de servicio');
select throws_ok(
  format($$ insert into public.services (org_id, name, price_gs) values (%L, 'Negativo', -1) $$, :'org'),
  '23514', null, 'Precio no negativo');
select lives_ok(
  format($$ update public.services set active = false where org_id = %L and name = 'Barba' $$, :'org'),
  'El dueño desactiva servicios');
select throws_ok(
  format($$ delete from public.services where org_id = %L $$, :'org'),
  '42501', null, 'Los servicios no se borran');

-- Stock solo por RPC
select throws_ok(
  format($$ insert into public.stock_levels (org_id, branch_id, product_id, qty) values (%L, %L, %L, 99) $$, :'org', :'branch', :'pomada'),
  '42501', null, 'El stock no se escribe directo');
select is((public.adjust_stock(:'branch', :'pomada', 'purchase', 10, 'Compra proveedor') ->> 'qty')::int, 10, 'Ingreso suma stock');
select is((public.adjust_stock(:'branch', :'pomada', 'adjust', 7, 'Conteo') ->> 'qty')::int, 7, 'Corrección fija el conteo real');
select is((public.adjust_stock(:'branch', :'pomada', 'adjust', 7) ->> 'qty')::int, 7, 'Mismo conteo: sin cambios');
select throws_ok(
  format($$ select public.adjust_stock(%L, %L, 'adjust', -1) $$, :'branch', :'pomada'),
  'P0001', 'El stock no puede ser negativo', 'No acepta stock negativo');
select throws_ok(
  format($$ select public.adjust_stock(%L, %L, 'purchase', 0) $$, :'branch', :'pomada'),
  'P0001', 'La cantidad tiene que ser mayor a cero', 'Ingreso mayor a cero');
select throws_ok(
  format($$ select public.adjust_stock(%L, %L, 'purchase', 1) $$, :'branch', :'sin_stock'),
  'P0001', 'Ese producto no lleva control de stock', 'Productos sin control de stock no se ajustan');
select results_eq(
  format($$ select qty_delta, reason::text from public.stock_movements where product_id = %L order by id $$, :'pomada'),
  $$ values (10, 'purchase'), (-3, 'adjust') $$,
  'Cada cambio queda como movimiento');

select throws_ok(
  format($$ insert into public.staff (org_id, branch_id, display_name) values (%L, %L, 'Cruzado') $$, :'org', :'branch_otro'),
  '23503', null, 'Un barbero no puede quedar en la sucursal de otro negocio');

-- Fotos: cada negocio en su carpeta
select lives_ok(
  format($$ insert into storage.objects (bucket_id, name, owner) values ('staff-photos', %L, %L) $$,
         :'org' || '/barbero.jpg', :'manager'),
  'Encargado sube fotos de su negocio');
select throws_ok(
  format($$ insert into storage.objects (bucket_id, name, owner) values ('staff-photos', %L, %L) $$,
         :'org_otro' || '/barbero.jpg', :'manager'),
  '42501', null, 'No sube fotos a otro negocio');

select tests.authenticate_as(:'reception');
select throws_ok(
  format($$ insert into storage.objects (bucket_id, name, owner) values ('staff-photos', %L, %L) $$,
         :'org' || '/otra.jpg', :'reception'),
  '42501', null, 'Recepción no sube fotos');

select * from finish();
rollback;
