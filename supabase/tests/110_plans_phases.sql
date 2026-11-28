-- Planes y prueba: fases (prueba → gracia → solo lectura → cancelada), funciones por plan,
-- bloqueos en la base (no solo en la UI), pagos y acciones del backoffice.
begin;
select plan(40);

select tests.create_user('pl-owner@test.local') as owner \gset
select tests.create_user('pl-admin@test.local') as admin \gset
insert into public.platform_admins (user_id) values (:'admin');

-- Un negocio por situación
select tests.create_org('pl-prueba', :'owner') as trial \gset
select tests.create_org('pl-gracia', :'owner') as grace \gset
select tests.create_org('pl-lectura', :'owner') as ro \gset
select tests.create_org('pl-cancelada', :'owner') as gone \gset
select tests.create_org('pl-inicial', :'owner', 'active', 'starter') as starter \gset
select tests.create_org('pl-pro', :'owner', 'active', 'pro') as pro \gset
select tests.create_org('pl-multi', :'owner', 'active', 'multi') as multi \gset
update public.subscriptions set trial_ends_at = now() - interval '1 day' where org_id = :'grace';
update public.subscriptions set trial_ends_at = now() - interval '5 days' where org_id = :'ro';
update public.subscriptions set trial_ends_at = now() - interval '11 days' where org_id = :'gone';
update public.subscriptions set current_period_end = now() + interval '20 days' where org_id in (:'starter', :'pro', :'multi');

-- Fases
select is(public.subscription_phase(:'trial'), 'trial', 'Recién creado: en prueba');
select is(public.subscription_phase(:'grace'), 'grace', 'Venció ayer: en gracia');
select is(public.subscription_phase(:'ro'), 'read_only', 'Venció hace 5 días: solo lectura');
select is(public.org_can_write(:'trial'), true, 'En prueba opera');
select is(public.org_can_write(:'grace'), true, 'En gracia sigue operando');
select is(public.org_can_write(:'ro'), false, 'En solo lectura no carga datos');
select is(public.has_module(:'ro', 'queue'), true, 'En solo lectura igual ve su información');
select private.subscription_tick();
select is((select status::text from public.subscriptions where org_id = :'gone'), 'canceled', '10 días después de vencer: cancelada');
select is(public.has_module(:'gone', 'queue'), false, 'Cancelada: sin acceso');
select is((select status::text from public.subscriptions where org_id = :'grace'), 'expired', 'La tarea diaria marca la vencida');
select is(public.org_can_write(:'grace'), true, '… y la gracia sigue valiendo (se calcula por fecha)');

-- Período pago vencido: misma regla
update public.subscriptions set current_period_end = now() - interval '2 days' where org_id = :'pro';
select is(public.subscription_phase(:'pro'), 'grace', 'Pago vencido hace 2 días: gracia');
update public.subscriptions set current_period_end = now() + interval '20 days' where org_id = :'pro';

-- Funciones por plan
select ok(public.has_module(:'starter', 'queue') and public.has_module(:'starter', 'cash') and public.has_module(:'starter', 'public_queue'),
  'Inicial: fila, caja y QR/TV');
select ok(not public.has_module(:'starter', 'inventory') and not public.has_module(:'starter', 'commissions')
          and not public.has_module(:'starter', 'reports_advanced') and not public.has_module(:'starter', 'export'),
  'Inicial: sin stock, comisiones, reportes avanzados ni exportar');
select ok(public.has_module(:'pro', 'inventory') and public.has_module(:'pro', 'commissions') and public.has_module(:'pro', 'goals')
          and public.has_module(:'pro', 'export') and not public.has_module(:'pro', 'multi_branch'),
  'Pro: stock, comisiones, metas y exportar; sin consolidado');
select ok(public.has_module(:'multi', 'multi_branch'), 'Multi: consolidado de sucursales');
select ok(public.has_module(:'trial', 'commissions') and not public.has_module(:'trial', 'multi_branch'), 'Prueba: funciones del Pro');
select is(public.org_limit(:'trial', 'max_branches'), 1, 'Prueba: 1 sucursal (Inicial)');
select is(public.org_limit(:'pro', 'max_staff'), 10, 'Pro: 10 barberos');
insert into public.org_modules (org_id, module_code, source) values (:'starter', 'inventory', 'manual');
select ok(public.has_module(:'starter', 'inventory'), 'El equipo de Glød puede habilitar una función a mano');
delete from public.org_modules where org_id = :'starter';

-- Bloqueos en la base (Inicial)
select tests.branch_of(:'starter') as sb \gset
insert into public.products (org_id, name, price_gs) values (:'starter', 'Pomada', 45000) returning id as pomada \gset
insert into public.services (org_id, name, price_gs) values (:'starter', 'Corte', 50000) returning id as corte \gset
insert into public.staff (org_id, branch_id, display_name, default_commission_pct) values (:'starter', :'sb', 'Ana', 40) returning id as ana \gset
update public.org_settings set commission_mode = 'percentage' where org_id = :'starter';
select tests.authenticate_as(:'owner');
select throws_ok(format($$ select public.adjust_stock(%L, %L, 'purchase', 5) $$, :'sb', :'pomada'), '42501',
  'El control de stock está disponible en el plan Pro', 'Inicial: no ajusta stock');
select throws_ok(format($$ select public.report_summary(%L, %L, 'week') $$, :'starter', :'sb'), '42501',
  'Los reportes de semana y mes están disponibles en el plan Pro', 'Inicial: sin reporte semanal');
select lives_ok(format($$ select public.report_summary(%L, %L, 'day') $$, :'starter', :'sb'), 'Inicial: reporte del día sí');
select throws_ok(format($$ select * from public.export_sales(%L, %L, 'day') $$, :'starter', :'sb'), '42501',
  'Exportar está disponible en el plan Pro', 'Inicial: sin exportar');
select throws_ok(format($$ select public.create_invitation(%L, 'enc@test.local', 'manager') $$, :'starter'), 'P0001',
  'El rol encargado está disponible en el plan Pro', 'Inicial: sin rol encargado');
select lives_ok(format($$ select public.create_invitation(%L, 'caj@test.local', 'reception') $$, :'starter'), 'Inicial: sí invita cajeros');
select throws_ok(format($$ insert into public.goals (org_id, metric, period, target) values (%L, 'revenue', 'day', 1) $$, :'starter'),
  '42501', null, 'Inicial: sin metas');
select public.open_cash(:'sb', 0);
select (public.complete_sale(:'sb', gen_random_uuid(),
  jsonb_build_array(jsonb_build_object('type', 'product', 'id', :'pomada', 'qty', 3), jsonb_build_object('type', 'service', 'id', :'corte', 'staff_id', :'ana')),
  '[{"method":"cash","amount":185000}]'::jsonb) ->> 'sale_id') as sale \gset
select is((select count(*)::int from public.stock_movements where ref_id = :'sale'), 0, 'Inicial: vende productos sin controlar stock');
select is((select sum(commission_gs)::bigint from public.sale_items where sale_id = :'sale'), 0::bigint,
  'Inicial: sin comisión aunque el ajuste esté prendido');

-- Pagos y backoffice
select throws_ok(format($$ select public.bo_register_payment(%L, 'pro', 1, 199000) $$, :'trial'), '42501', null, 'Un dueño no registra pagos');
select tests.authenticate_as(:'admin');
select lives_ok(format($$ select public.bo_register_payment(%L, 'pro', 1, 199000, 'transfer', 'Comprobante 123') $$, :'trial'),
  'El admin registra un pago');
select is(public.subscription_phase(:'trial'), 'active', 'Al pagar queda activo');
select is(public.org_limit(:'trial', 'max_staff'), 10, '… con los límites del plan pagado');
select tests.as_superuser();
select (select current_period_end from public.subscriptions where org_id = :'trial') as end1 \gset
select tests.authenticate_as(:'admin');
select public.bo_register_payment(:'trial', 'pro', 2, 398000);
select tests.as_superuser();
select ok((select current_period_end from public.subscriptions where org_id = :'trial') > :'end1'::timestamptz + interval '55 days',
  'Renovar el mismo plan suma al final del período vigente');
select tests.authenticate_as(:'admin');
select throws_ok(format($$ select public.bo_extend_trial(%L, 7) $$, :'trial'), 'P0001',
  'Solo se extiende una prueba (el negocio todavía no pagó)', 'No se "extiende prueba" a quien ya pagó');
select lives_ok(format($$ select public.bo_extend_trial(%L, 7) $$, :'ro'), 'Extender la prueba de un vencido');
select is(public.subscription_phase(:'ro'), 'trial', 'Vuelve a estar en prueba');
select lives_ok(format($$ select public.bo_suspend(%L, 'No pagó') $$, :'multi'), 'Suspender un negocio');
select is(public.subscription_phase(:'multi'), 'canceled', 'Suspendido = sin acceso');

select tests.authenticate_as(:'owner');
select is((select count(*)::int from public.platform_payments where org_id = :'trial'), 2, 'El dueño ve su historial de pagos');

select * from finish();
rollback;
