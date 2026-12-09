-- Reportes y metas: totales correctos, días en hora de Asunción, anuladas afuera, permisos.
begin;
select plan(24);

select tests.create_user('r-owner@test.local') as owner \gset
select tests.create_user('r-manager@test.local') as manager \gset
select tests.create_user('r-reception@test.local') as reception \gset
select tests.create_user('r-ana@test.local') as u_ana \gset
select tests.create_user('r-beto@test.local') as u_beto \gset
select tests.create_user('r-otro@test.local') as otro \gset
select tests.create_org('r-negocio', :'owner') as org \gset
select tests.create_org('r-otro', :'otro') as org_otro \gset
select tests.branch_of(:'org') as branch \gset
select tests.add_member(:'org', :'manager', 'manager');
select tests.add_member(:'org', :'reception', 'reception');
select tests.add_member(:'org', :'u_ana', 'barber', array[:'branch']::uuid[]);
select tests.add_member(:'org', :'u_beto', 'barber', array[:'branch']::uuid[]);
insert into public.staff (org_id, branch_id, user_id, display_name) values (:'org', :'branch', :'u_ana', 'Ana') returning id as ana \gset
insert into public.staff (org_id, branch_id, user_id, display_name) values (:'org', :'branch', :'u_beto', 'Beto') returning id as beto \gset
insert into public.services (org_id, name, price_gs) values (:'org', 'Corte', 50000) returning id as corte \gset
insert into public.products (org_id, name, price_gs) values (:'org', 'Pomada', 45000) returning id as pomada \gset
insert into public.cash_sessions (org_id, branch_id, opening_gs) values (:'org', :'branch', 0) returning id as caja \gset

-- Ventas con hora fija (como superusuario). Asunción = UTC−3. Miércoles 25/11/2026.
create temp table seed_sales (n int, total bigint, at timestamptz, status text, kind text, staff uuid);
insert into seed_sales values
  (1, 50000,  '2026-11-25 18:00Z', 'completed', 'service', :'ana'),   -- 25/11 15:00
  (2, 45000,  '2026-11-26 02:30Z', 'completed', 'product', null),     -- 25/11 23:30: sigue siendo 25
  (3, 30000,  '2026-11-26 04:00Z', 'completed', 'service', :'beto'),  -- 26/11 01:00
  (4, 100000, '2026-11-25 19:00Z', 'voided',    'service', :'ana'),   -- anulada: no cuenta
  (5, 20000,  '2026-11-24 15:00Z', 'completed', 'service', :'ana');   -- martes 24/11

insert into public.sales (id, org_id, branch_id, cash_session_id, client_request_id, total_gs, status, created_at, voided_at, void_reason)
select gen_random_uuid(), :'org', :'branch', :'caja', gen_random_uuid(), total, status::public.sale_status, at,
       case when status = 'voided' then at end, case when status = 'voided' then 'test' end
from seed_sales;
insert into public.sale_items (org_id, sale_id, item_type, service_id, product_id, staff_id, name_snapshot, qty, unit_price_gs, total_gs)
select :'org', s.id, x.kind::public.sale_item_type,
       case when x.kind = 'service' then :'corte'::uuid end, case when x.kind = 'product' then :'pomada'::uuid end,
       x.staff, 'Item ' || x.n, 1, x.total, x.total
from public.sales s join seed_sales x on x.at = s.created_at and x.total = s.total_gs
where s.org_id = :'org';
insert into public.payments (org_id, sale_id, method, amount_gs)
select :'org', id, 'cash', total_gs from public.sales where org_id = :'org';

-- Reporte del dueño
select tests.authenticate_as(:'owner');
select public.report_summary(:'org', :'branch', 'day', '2026-11-25') as day \gset
select is((:'day'::jsonb ->> 'revenue_gs')::bigint, 95000::bigint, 'Ingresos del día: incluye 23:30 hora local y excluye la anulada');
select is((:'day'::jsonb ->> 'prev_revenue_gs')::bigint, 20000::bigint, 'Día anterior para comparar');
select is((:'day'::jsonb ->> 'sales_count')::int, 2, 'Cantidad de ventas');
select is((:'day'::jsonb ->> 'services_count')::int, 1, 'Servicios hechos');
select is((:'day'::jsonb ->> 'products_gs')::bigint, 45000::bigint, 'Productos vendidos');
select is(jsonb_array_length(:'day'::jsonb -> 'daily'), 7, 'Gráfico de hoy: últimos 7 días');
select is((:'day'::jsonb -> 'daily' -> 6 ->> 'day'), '2026-11-25', 'Termina en el día consultado');
select is(
  (select (x ->> 'revenue_gs')::bigint from jsonb_array_elements(:'day'::jsonb -> 'by_staff') x where x ->> 'name' = 'Ana'),
  50000::bigint, 'Ana generó 50.000 ese día (sin la anulada)');

select public.report_summary(:'org', null, 'week', '2026-11-25') as week \gset
select is((:'week'::jsonb ->> 'revenue_gs')::bigint, 145000::bigint, 'Semana lunes 23 a domingo 29');
select is(:'week'::jsonb ->> 'from', '2026-11-23', 'La semana empieza el lunes');
select is(public.report_summary(:'org', null, 'month', '2026-11-25') ->> 'to', '2026-11-30', 'El mes termina el 30');
select is(
  (select count(*)::int from public.export_sales(:'org', :'branch', 'day', '2026-11-25')), 3,
  'El CSV del día trae las 3 ventas (incluida la anulada, marcada)');
select is(
  (select estado from public.export_sales(:'org', :'branch', 'day', '2026-11-25') where total = 100000), 'Anulada',
  'La anulada figura como tal');

-- Metas: las pone el dueño
select tests.authenticate_as(:'manager');
select throws_ok(
  format($$ insert into public.goals (org_id, staff_id, metric, period, target) values (%L, %L, 'revenue', 'day', 100000) $$, :'org', :'ana'),
  '42501', null, 'El encargado no pone metas');
select throws_ok(format($$ select public.report_summary(%L, %L, 'week', '2026-11-25') $$, :'org', :'branch'), '42501', null,
  'El encargado no ve la semana');
select throws_ok(format($$ select * from public.export_sales(%L, %L, 'day', '2026-11-25') $$, :'org', :'branch'), '42501', null,
  'El encargado no exporta');
select tests.authenticate_as(:'owner');
select lives_ok(
  format($$ insert into public.goals (org_id, staff_id, metric, period, target) values (%L, %L, 'revenue', 'day', 100000) $$, :'org', :'ana'),
  'El dueño carga la meta diaria de Ana');
select throws_ok(
  format($$ insert into public.goals (org_id, staff_id, metric, period, target) values (%L, %L, 'revenue', 'day', 1) $$, :'org', :'ana'),
  '23505', null, 'Una sola meta por barbero, métrica y período');
select is(
  (select (x ->> 'goal_gs')::bigint from jsonb_array_elements(public.report_summary(:'org', :'branch', 'day', '2026-11-25') -> 'by_staff') x
   where x ->> 'name' = 'Ana'), 100000::bigint, 'El reporte trae la meta de Ana');

-- Permisos
select tests.authenticate_as(:'reception');
select throws_ok(format($$ select public.report_summary(%L, null, 'day') $$, :'org'), '42501', null, 'Recepción no ve reportes');
select tests.authenticate_as(:'u_ana');
select throws_ok(
  format($$ insert into public.goals (org_id, staff_id, metric, period, target) values (%L, %L, 'revenue', 'week', 1) $$, :'org', :'ana'),
  '42501', null, 'El barbero no se pone metas');
select lives_ok(format($$ select public.my_day(%L) $$, :'ana'), 'Ana ve su día');
select throws_ok(format($$ select public.my_day(%L) $$, :'beto'), '42501', null, 'Ana no ve el día de Beto');
select tests.authenticate_as(:'otro');
select throws_ok(format($$ select public.report_summary(%L, null, 'day') $$, :'org'), '42501', null, 'Otro negocio no ve reportes ajenos');

select * from finish();
rollback;
