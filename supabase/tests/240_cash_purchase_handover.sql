-- Caja: compra de mercadería (egreso + stock, anular revierte) y efectivo en manos de barberos.
begin;
select plan(21);

select tests.create_user('cp-owner@test.local') as owner \gset
select tests.create_user('cp-reception@test.local') as reception \gset
select tests.create_user('cp-ana@test.local') as u_ana \gset
select tests.create_user('cp-otro@test.local') as otro \gset
select tests.create_org('cp-negocio', :'owner') as org \gset
select tests.create_org('cp-otro', :'otro') as org_otro \gset
select tests.branch_of(:'org') as branch \gset
select tests.add_member(:'org', :'reception', 'reception');
select tests.add_member(:'org', :'u_ana', 'barber', array[:'branch']::uuid[]);
insert into public.staff (org_id, branch_id, user_id, display_name) values (:'org', :'branch', :'u_ana', 'Ana') returning id as ana \gset
insert into public.services (org_id, name, price_gs) values (:'org', 'Corte', 50000) returning id as corte \gset
insert into public.products (org_id, name, price_gs, cost_gs) values (:'org', 'Pomada', 45000, 25000) returning id as pomada \gset
insert into public.products (org_id, name, price_gs, track_stock) values (:'org', 'Café', 5000, false) returning id as cafe \gset

select tests.authenticate_as(:'reception');
select (public.open_cash(:'branch', 100000, 'Mañana') ->> 'id') as session \gset

-- Compra de mercadería: la hace el cajero; sale plata de la caja y suma stock
select (public.register_stock_purchase(:'session', 60000, null,
  format('[{"product_id":"%s","qty":3}]', :'pomada')::jsonb) ->> 'id') as mov \gset
select is((select qty from public.stock_levels where branch_id = :'branch' and product_id = :'pomada'), 3, 'La compra suma stock');
select is(public.cash_expected(:'session'), 40000::bigint, 'Y sale de la caja (100.000 − 60.000)');
select is((select note from public.cash_movements where id = :'mov'), 'Compra de mercadería', 'Con motivo por defecto');
select is(public.cash_summary(:'session') -> 'movements' -> 0 -> 'items' -> 0 ->> 'name', 'Pomada', 'El resumen dice qué mercadería entró');
select throws_ok(format($$ select public.register_stock_purchase(%L, 5000, 'x', '[{"product_id":"%s","qty":1}]') $$, :'session', :'cafe'),
  'P0001', 'Hay un producto que no lleva control de stock', 'Solo productos con control de stock');
select throws_ok(format($$ select public.register_stock_purchase(%L, 5000, 'x', '[]') $$, :'session'),
  'P0001', 'Cargá al menos un producto', 'Al menos un producto');

-- El barbero no compra mercadería
select tests.authenticate_as(:'u_ana');
select throws_ok(format($$ select public.register_stock_purchase(%L, 5000, 'x', '[{"product_id":"%s","qty":1}]') $$, :'session', :'pomada'),
  '42501', null, 'El barbero no registra compras');

-- Anular la compra (dueño) revierte el stock con un movimiento inverso
select tests.authenticate_as(:'owner');
select lives_ok(format($$ select public.void_cash_movement(%L, 'Se cargó dos veces') $$, :'mov'), 'El dueño anula la compra');
select is((select qty from public.stock_levels where branch_id = :'branch' and product_id = :'pomada'), 0, 'El stock vuelve atrás');
select is((select count(*)::int from public.stock_movements where ref_id = :'mov' and reason = 'void'), 1, 'Con movimiento inverso (nada se borra)');
select is(public.cash_expected(:'session'), 100000::bigint, 'Y la plata vuelve al esperado');

-- Si ya se vendió parte, no se puede anular
select (public.register_stock_purchase(:'session', 30000, 'Proveedor', format('[{"product_id":"%s","qty":1}]', :'pomada')::jsonb) ->> 'id') as mov2 \gset
select public.complete_sale(:'branch', gen_random_uuid(), format('[{"type":"product","id":"%s"}]', :'pomada')::jsonb, '[{"method":"card","amount":45000}]');
select throws_ok(format($$ select public.void_cash_movement(%L, 'Error') $$, :'mov2'), 'P0001', null, 'Ya vendida: no se anula');

-- Efectivo en manos de barberos
select tests.authenticate_as(:'u_ana');
select public.register_service(:'branch', gen_random_uuid(), :'ana', format('[{"type":"service","id":"%s"}]', :'corte')::jsonb,
  '[{"method":"cash","amount":50000}]');
select public.register_service(:'branch', gen_random_uuid(), :'ana', format('[{"type":"service","id":"%s"}]', :'corte')::jsonb,
  '[{"method":"transfer","amount":50000}]');
select tests.authenticate_as(:'reception');
select is((public.cash_summary(:'session') -> 'barber_cash' -> 0 ->> 'pending_gs')::bigint, 50000::bigint,
  'La caja ve que Ana tiene Gs. 50.000 en efectivo (la transferencia no cuenta)');
select throws_ok(format($$ select public.receive_barber_cash(%L, %L, 60000) $$, :'session', :'ana'), 'P0001', null,
  'No se recibe más de lo que tiene');
select lives_ok(format($$ select public.receive_barber_cash(%L, %L, 50000) $$, :'session', :'ana'), 'El cajero recibe el efectivo');
select is((public.cash_summary(:'session') -> 'barber_cash' -> 0 ->> 'pending_gs')::bigint, 0::bigint, 'Ana ya no debe nada');
select is((select count(*)::int from public.cash_handovers), 1, 'Queda registrada la entrega');

select tests.authenticate_as(:'u_ana');
select throws_ok(format($$ select public.receive_barber_cash(%L, %L, 1000) $$, :'session', :'ana'), '42501', null,
  'El barbero no se registra la entrega a sí mismo');
select is_empty('select 1 from public.cash_handovers', 'El barbero no ve las entregas de la caja');

-- Otro negocio no ve nada
select tests.authenticate_as(:'otro');
select is_empty('select 1 from public.cash_handovers', 'Otro negocio no ve las entregas');
select throws_ok(format($$ select public.register_stock_purchase(%L, 1000, 'x', '[{"product_id":"%s","qty":1}]') $$, :'session', :'pomada'),
  '42501', null, 'Otro negocio no compra en esta caja');

select * from finish();
rollback;
