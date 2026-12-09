-- Encargado: opera el local (día, stock, equipo sin comisiones); el negocio es del dueño.
begin;
select plan(9);

select tests.create_user('mp-owner@test.local') as owner \gset
select tests.create_user('mp-manager@test.local') as manager \gset
select tests.create_org('mp-negocio', :'owner') as org \gset
select tests.branch_of(:'org') as branch \gset
select tests.add_member(:'org', :'manager', 'manager');
insert into public.staff (org_id, branch_id, display_name, default_commission_pct) values (:'org', :'branch', 'Ana', 40) returning id as ana \gset
insert into public.products (org_id, name, price_gs) values (:'org', 'Pomada', 45000) returning id as pomada \gset

select tests.authenticate_as(:'manager');
select lives_ok(format($$ select public.report_summary(%L, %L, 'day') $$, :'org', :'branch'), 'El encargado ve el día de su sucursal');
select throws_ok(format($$ select public.report_summary(%L, null, 'day') $$, :'org'), '42501', null, 'No ve el consolidado');
select lives_ok(format($$ select public.adjust_stock(%L, %L, 'purchase', 5) $$, :'branch', :'pomada'), 'Maneja el stock');
select lives_ok(format($$ update public.staff set chair_label = 'Sillón 9' where id = %L $$, :'ana'), 'Edita el sillón de un barbero');
select throws_ok(format($$ update public.staff set default_commission_pct = 50 where id = %L $$, :'ana'), '42501',
  'La comisión del barbero la define el dueño', 'No cambia comisiones');
select lives_ok(format($$ insert into public.staff (org_id, branch_id, display_name) values (%L, %L, 'Nuevo') $$, :'org', :'branch'),
  'Agrega un barbero (sin comisión)');
select throws_ok(format($$ insert into public.staff (org_id, branch_id, display_name, default_commission_pct) values (%L, %L, 'Otro', 30) $$, :'org', :'branch'),
  '42501', 'La comisión del barbero la define el dueño', 'No le pone comisión');

select tests.authenticate_as(:'owner');
select lives_ok(format($$ update public.staff set default_commission_pct = 50 where id = %L $$, :'ana'), 'El dueño cambia comisiones');
select lives_ok(format($$ select public.report_summary(%L, %L, 'month') $$, :'org', :'branch'), 'El dueño ve el mes');

select * from finish();
rollback;
