-- Cobro, stock y caja: atomicidad, idempotencia, snapshots, stock bloqueado, anulación, permisos.
begin;
select plan(35);

select tests.create_user('s-owner@test.local') as owner \gset
select tests.create_user('s-manager@test.local') as manager \gset
select tests.create_user('s-reception@test.local') as reception \gset
select tests.create_user('s-barber@test.local') as u_barber \gset
select tests.create_user('s-otro@test.local') as otro \gset
select tests.create_org('s-negocio', :'owner') as org \gset
select tests.create_org('s-otro', :'otro') as org_otro \gset
select tests.branch_of(:'org') as branch \gset
select tests.branch_of(:'org_otro') as branch_otro \gset
select tests.add_member(:'org', :'manager', 'manager');
select tests.add_member(:'org', :'reception', 'reception');
select tests.add_member(:'org', :'u_barber', 'barber', array[:'branch']::uuid[]);
insert into public.staff (org_id, branch_id, user_id, display_name, default_commission_pct)
values (:'org', :'branch', :'u_barber', 'Ana', 40) returning id as ana \gset
insert into public.services (org_id, name, price_gs) values (:'org', 'Corte', 50000) returning id as corte \gset
insert into public.products (org_id, name, price_gs, cost_gs) values (:'org', 'Pomada', 45000, 25000) returning id as pomada \gset
insert into public.stock_levels (org_id, branch_id, product_id, qty) values (:'org', :'branch', :'pomada', 2);

-- Turno atendido y pendiente de cobro
select tests.authenticate_as(:'reception');
select (public.create_visit(:'branch', 'Julio') ->> 'id') as visit \gset
select tests.authenticate_as(:'u_barber');
select public.call_next(:'ana');
select public.start_visit(:'visit');
select public.finish_visit(:'visit', jsonb_build_array(jsonb_build_object('service_id', :'corte')));

-- Sin caja abierta no se cobra
select tests.authenticate_as(:'reception');
select throws_ok(
  format($$ select public.complete_sale(%L, gen_random_uuid(), '[{"type":"service","id":"%s"}]', '[{"method":"cash","amount":50000}]', %L) $$,
         :'branch', :'corte', :'visit'),
  'P0001', 'Abrí la caja para poder cobrar', 'Sin caja abierta no se cobra');

-- Caja
select tests.authenticate_as(:'u_barber');
select throws_ok(format($$ select public.open_cash(%L, 100000) $$, :'branch'), '42501', null, 'El barbero no abre caja');
select tests.authenticate_as(:'reception');
select (public.open_cash(:'branch', 200000, 'Mañana') ->> 'id') as session \gset
select throws_ok(format($$ select public.open_cash(%L, 0) $$, :'branch'), 'P0001', 'Ya hay una caja abierta en esta sucursal', 'Una sola caja abierta');

-- Validaciones del cobro
select throws_ok(
  format($$ select public.complete_sale(%L, gen_random_uuid(), '[{"type":"service","id":"%s"}]', '[{"method":"cash","amount":40000}]', %L) $$,
         :'branch', :'corte', :'visit'),
  'P0001', 'Los pagos (Gs. 40.000) no coinciden con el total (Gs. 50.000)', 'Los pagos tienen que sumar el total');
select throws_ok(
  format($$ select public.complete_sale(%L, gen_random_uuid(), '[]', '[{"method":"cash","amount":1}]', %L) $$, :'branch', :'visit'),
  'P0001', 'Agregá al menos un servicio o producto', 'Sin ítems no se cobra');
select throws_ok(
  format($$ select public.complete_sale(%L, gen_random_uuid(), '[{"type":"service","id":"%s"}]', '[{"method":"cash","amount":50000,"tendered":20000}]', %L) $$,
         :'branch', :'corte', :'visit'),
  'P0001', 'El efectivo recibido no alcanza', 'El efectivo recibido alcanza');
select is((select count(*)::int from public.sales), 0, 'Los cobros fallidos no dejan nada (atomicidad)');
select is((select qty from public.stock_levels where product_id = :'pomada'), 2, 'Ni tocan el stock');

-- Cobro OK: corte + 1 pomada, dividido efectivo (con vuelto) + transferencia
select gen_random_uuid() as req \gset
select public.complete_sale(:'branch', :'req',
  jsonb_build_array(jsonb_build_object('type', 'service', 'id', :'corte'), jsonb_build_object('type', 'product', 'id', :'pomada', 'qty', 1)),
  '[{"method":"cash","amount":55000,"tendered":60000},{"method":"transfer","amount":40000}]'::jsonb, :'visit') as sale_json \gset
select is((:'sale_json'::jsonb ->> 'total_gs')::bigint, 95000::bigint, 'Total = 50.000 + 45.000');
select is((:'sale_json'::jsonb ->> 'change_gs')::bigint, 5000::bigint, 'Vuelto de 5.000');
select (:'sale_json'::jsonb ->> 'sale_id') as sale \gset
select is((select status::text from public.visits where id = :'visit'), 'done', 'El turno queda atendido');
select is((select qty from public.stock_levels where product_id = :'pomada'), 1, 'Descuenta el stock');
select results_eq(
  format($$ select name_snapshot, unit_price_gs, commission_pct from public.sale_items where sale_id = %L order by item_type $$, :'sale'),
  $$ values ('Corte', 50000::bigint, 0::numeric), ('Pomada', 45000::bigint, 0::numeric) $$,
  'Guarda precio y comisión del momento (0 % porque el negocio no usa comisiones)');
select is((select staff_id from public.sale_items where sale_id = :'sale' and item_type = 'service'), :'ana'::uuid, 'El servicio queda a nombre de quien lo hizo');

-- Idempotencia: el mismo pedido no cobra dos veces
select is(
  (public.complete_sale(:'branch', :'req', '[{"type":"service","id":"00000000-0000-0000-0000-000000000000"}]', '[]', :'visit') ->> 'repeated')::boolean,
  true, 'Doble toque: devuelve la misma venta');
select is((select count(*)::int from public.sales), 1, 'Y no crea otra');
select throws_ok(
  format($$ select public.complete_sale(%L, gen_random_uuid(), '[{"type":"service","id":"%s"}]', '[{"method":"cash","amount":50000}]', %L) $$,
         :'branch', :'corte', :'visit'),
  'P0001', 'Ese turno no está pendiente de cobro', 'Un turno cobrado no se vuelve a cobrar');

-- Snapshot: cambiar el precio después no toca la venta (los precios los cambia el dueño)
select tests.authenticate_as(:'owner');
update public.services set price_gs = 60000 where id = :'corte';
select is((select unit_price_gs from public.sale_items where sale_id = :'sale' and item_type = 'service'), 50000::bigint, 'El precio viejo queda en la venta');

-- Stock insuficiente: se bloquea (decisión 27/11/2026)
select tests.authenticate_as(:'reception');
select throws_ok(
  format($$ select public.complete_sale(%L, gen_random_uuid(), '[{"type":"product","id":"%s","qty":2}]', '[{"method":"cash","amount":90000}]') $$,
         :'branch', :'pomada'),
  'P0001', 'Stock insuficiente de Pomada (quedan 1)', 'No vende más de lo que hay');
select lives_ok(
  format($$ select public.complete_sale(%L, gen_random_uuid(), '[{"type":"product","id":"%s"}]', '[{"method":"qr","amount":45000}]') $$,
         :'branch', :'pomada'),
  'Venta suelta de producto, sin turno');
select is((select qty from public.stock_levels where product_id = :'pomada'), 0, 'Stock en 0');

-- Comisiones activadas: se calculan con el % del barbero
update public.org_settings set commission_mode = 'percentage' where org_id = :'org';
select tests.as_superuser();
update public.org_settings set commission_mode = 'percentage' where org_id = :'org';
select tests.authenticate_as(:'reception');
select (public.complete_sale(:'branch', gen_random_uuid(),
  jsonb_build_array(jsonb_build_object('type', 'service', 'id', :'corte', 'staff_id', :'ana')),
  '[{"method":"card","amount":60000}]'::jsonb) ->> 'sale_id') as sale_com \gset
select results_eq(format($$ select commission_pct, commission_gs from public.sale_items where sale_id = %L $$, :'sale_com'),
  $$ values (40::numeric, 24000::bigint) $$, 'Con comisiones: 40 % de Ana sobre 60.000');

-- Caja: egreso, resumen y anulación
select lives_ok(format($$ select public.add_cash_movement(%L, 'expense', 15000, 'Insumos') $$, :'session'), 'Registra un egreso');
select is(public.cash_expected(:'session'), (200000 + 55000 - 15000)::bigint, 'Esperado = fondo + efectivo − egresos');
select is((public.cash_summary(:'session') -> 'by_method' ->> 'transfer')::bigint, 40000::bigint, 'Resumen por medio de pago');

select throws_ok(format($$ select public.void_sale(%L, 'Error de carga') $$, :'sale'), '42501',
  'Solo el dueño o el encargado pueden anular ventas', 'Recepción no anula');
select tests.authenticate_as(:'manager');
select throws_ok(format($$ select public.void_sale(%L, '') $$, :'sale'), 'P0001', 'Escribí el motivo de la anulación', 'Anular pide motivo');
select lives_ok(format($$ select public.void_sale(%L, 'Cobro duplicado') $$, :'sale'), 'Encargado anula');
select is((select qty from public.stock_levels where product_id = :'pomada'), 1, 'La anulación devuelve el stock');
select is((select status::text from public.visits where id = :'visit'), 'pending_payment', 'El turno vuelve a pendiente de cobro');
select is(public.cash_expected(:'session'), (200000 - 15000)::bigint, 'La venta anulada no cuenta en la caja');

-- Cierre
select tests.authenticate_as(:'reception');
select is((public.close_cash(:'session', 180000) ->> 'difference_gs')::bigint, -5000::bigint, 'Cierre con faltante de 5.000');
select throws_ok(format($$ select public.add_cash_movement(%L, 'expense', 1000, 'Tarde') $$, :'session'), 'P0001',
  'La caja ya está cerrada', 'Caja cerrada no acepta movimientos');

-- Aislamiento
select tests.authenticate_as(:'otro');
select is_empty('select 1 from public.sales', 'Otro negocio no ve ventas');
select throws_ok(format($$ select public.open_cash(%L, 1000) $$, :'branch'), '42501', null, 'Otro negocio no abre caja ajena');

select * from finish();
rollback;
