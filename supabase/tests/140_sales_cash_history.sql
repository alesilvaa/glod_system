-- Ventas por día, cierres anteriores, anular movimientos y permisos de la caja.
begin;
select plan(32);

select tests.create_user('sh-owner@test.local') as owner \gset
select tests.create_user('sh-manager@test.local') as manager \gset
select tests.create_user('sh-reception@test.local') as reception \gset
select tests.create_user('sh-barber@test.local') as u_barber \gset
select tests.create_user('sh-otro@test.local') as otro \gset
select tests.create_org('sh-negocio', :'owner') as org \gset
select tests.create_org('sh-otro', :'otro') as org_otro \gset
select tests.branch_of(:'org') as branch \gset
select tests.branch_of(:'org_otro') as branch_otro \gset
select tests.add_member(:'org', :'manager', 'manager');
select tests.add_member(:'org', :'reception', 'reception');
select tests.add_member(:'org', :'u_barber', 'barber', array[:'branch']::uuid[]);
insert into public.staff (org_id, branch_id, user_id, display_name) values (:'org', :'branch', :'u_barber', 'Ana') returning id as ana \gset
insert into public.services (org_id, name, price_gs) values (:'org', 'Corte', 50000) returning id as corte \gset

select tests.authenticate_as(:'reception');
select (public.open_cash(:'branch', 100000, 'Mañana') ->> 'id') as session \gset
select (public.complete_sale(:'branch', gen_random_uuid(),
  jsonb_build_array(jsonb_build_object('type', 'service', 'id', :'corte', 'staff_id', :'ana')),
  '[{"method":"cash","amount":50000,"tendered":60000}]'::jsonb) ->> 'sale_id') as sale \gset
select (public.complete_sale(:'branch', gen_random_uuid(),
  jsonb_build_array(jsonb_build_object('type', 'service', 'id', :'corte')),
  '[{"method":"qr","amount":50000}]'::jsonb) ->> 'sale_id') as sale_noche \gset

-- La segunda venta fue anoche a las 23:30 de Asunción (ya es "hoy" en UTC): cuenta para ayer.
select tests.as_superuser();
select (now() at time zone 'America/Asuncion')::date as hoy \gset
update public.sales set created_at = ((:'hoy'::date - 1) + time '23:30') at time zone 'America/Asuncion' where id = :'sale_noche';
-- La primera, hoy a las 00:00 en punto (borde del día).
update public.sales set created_at = :'hoy'::date::timestamp at time zone 'America/Asuncion' where id = :'sale';

-- Ventas
select tests.authenticate_as(:'reception');
select public.list_sales(:'branch', :'hoy') as dia \gset
select is(jsonb_array_length(:'dia'::jsonb), 1, 'El día se corta con la hora del negocio (no UTC)');
select is(:'dia'::jsonb -> 0 ->> 'id', :'sale', 'Las 00:00 son del día nuevo');
select is(public.list_sales(:'branch', :'hoy'::date - 1) -> 0 ->> 'id', :'sale_noche', 'Las 23:30 son del día anterior');
select is(:'dia'::jsonb -> 0 ->> 'charged_by', 'sh-reception', 'Dice quién cobró');
select is(:'dia'::jsonb -> 0 -> 'items' -> 0 ->> 'staff', 'Ana', 'Dice qué barbero hizo cada ítem');
select is((:'dia'::jsonb -> 0 -> 'payments' -> 0 ->> 'tendered_gs')::bigint, 60000::bigint, 'Incluye lo recibido, para el vuelto');
select ok(:'dia'::jsonb::text !~ 'commission|unit_cost', 'No expone costos ni comisiones');
select is(jsonb_array_length(public.list_sales(:'branch', null, :'session')), 2, 'También lista por caja');
select throws_ok(format($$ select public.list_sales(%L) $$, :'branch'), 'P0001', 'Elegí un día o una caja', 'Pide un día o una caja');

-- Anular movimientos
select (public.add_cash_movement(:'session', 'expense', 15000, 'Insumos') ->> 'id') as mov \gset
select (public.add_cash_movement(:'session', 'deposit', 5000, 'Cambio') ->> 'id') as ingreso \gset
select is(public.cash_expected(:'session'), 140000::bigint, 'Esperado = 100.000 + 50.000 − 15.000 + 5.000');
select throws_ok(format($$ select public.void_cash_movement(%L, 'Me equivoqué') $$, :'mov'), '42501',
  'Solo el dueño o el encargado pueden anular movimientos', 'Recepción no anula movimientos');
select tests.authenticate_as(:'u_barber');
select throws_ok(format($$ select public.void_cash_movement(%L, 'Me equivoqué') $$, :'mov'), 'P0002', null, 'El barbero ni lo ve');
select tests.authenticate_as(:'manager');
select throws_ok(format($$ select public.void_cash_movement(%L, ' ') $$, :'mov'), 'P0001', 'Escribí el motivo de la anulación', 'Anular pide motivo');
select is((public.void_cash_movement(:'mov', 'Monto mal cargado') ->> 'expected_gs')::bigint, 155000::bigint, 'El egreso anulado vuelve al esperado');
select throws_ok(format($$ select public.void_cash_movement(%L, 'Otra vez') $$, :'mov'), 'P0001', 'Ese movimiento ya está anulado', 'No se anula dos veces');
select is((public.void_cash_movement(:'ingreso', 'No entró') ->> 'expected_gs')::bigint, 150000::bigint, 'El ingreso anulado se resta');
select is(jsonb_array_length(public.cash_summary(:'session') -> 'movements'), 2, 'Los anulados siguen visibles');
select is(public.cash_summary(:'session') -> 'movements' -> 0 ->> 'void_reason', 'Monto mal cargado', '… con su motivo');
select throws_ok(format($$ update public.cash_movements set voided_at = null where id = %L $$, :'mov'), '42501', null,
  'No se puede des-anular directo en la tabla');
select tests.as_superuser();
select is((select count(*)::int from public.audit_log where action = 'cash.movement_voided' and entity_id = :'mov' and diff ->> 'amount_gs' = '15000'),
  1, 'Queda en la auditoría');

-- Cierre con diferencia y nota
select tests.authenticate_as(:'reception');
select (public.add_cash_movement(:'session', 'withdrawal', 10000, 'Retiro') ->> 'id') as retiro \gset
select is(jsonb_array_length(public.list_cash_closings(:'branch')), 0, 'La caja abierta no es un cierre');
select public.close_cash(:'session', 138000, 'Faltó dar un vuelto');
select public.list_cash_closings(:'branch') as cierres \gset
select is((:'cierres'::jsonb -> 0 ->> 'difference_gs')::bigint, -2000::bigint, 'El cierre guarda la diferencia');
select is(:'cierres'::jsonb -> 0 ->> 'note', 'Faltó dar un vuelto', '… la nota');
select is(:'cierres'::jsonb -> 0 ->> 'closed_by', 'sh-reception', '… y quién cerró');
select is(jsonb_array_length(public.list_cash_closings(:'branch', (:'cierres'::jsonb -> 0 ->> 'closed_at')::timestamptz)), 0,
  'Pedir los anteriores no repite el último');
select tests.authenticate_as(:'owner');
select throws_ok(format($$ select public.void_cash_movement(%L, 'Tarde') $$, :'retiro'), 'P0001',
  'La caja de ese movimiento ya está cerrada', 'Con la caja cerrada no se anula');

-- Permisos y aislamiento
select tests.authenticate_as(:'u_barber');
select throws_ok(format($$ select public.list_sales(%L, current_date) $$, :'branch'), '42501', null, 'El barbero no ve las ventas del local');
select throws_ok(format($$ select public.list_cash_closings(%L) $$, :'branch'), '42501', null, 'Ni los cierres');
select tests.authenticate_as(:'otro');
select is(public.cash_expected(:'session'), null, 'Otro negocio no ve el esperado aunque tenga el id de la caja');
select is(public.cash_summary(:'session'), null, 'Ni el resumen');
select throws_ok(format($$ select public.list_sales(%L, null, %L) $$, :'branch', :'session'), '42501', null, 'Ni las ventas');
select is(public.list_sales(:'branch_otro', null, :'session'), '[]'::jsonb, 'Ni combinando su sucursal con una caja ajena');

select * from finish();
rollback;
