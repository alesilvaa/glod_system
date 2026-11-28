-- Entitlements: funciones por plan (Inicial/Pro/Multi), prueba con funciones del Pro y límites del Inicial,
-- 3 días de gracia operando y después solo lectura.
begin;
select plan(19);

select tests.create_user('trial@test.local') as u_trial \gset
select tests.create_user('starter@test.local') as u_starter \gset
select tests.create_user('expired@test.local') as u_expired \gset
select tests.create_user('canceled@test.local') as u_canceled \gset
select tests.create_org('en-prueba', :'u_trial') as org_trial \gset
select tests.create_org('inicial', :'u_starter', 'active', 'starter') as org_starter \gset
select tests.create_org('vencido', :'u_expired') as org_expired \gset
select tests.create_org('cancelado', :'u_canceled', 'canceled', 'starter') as org_canceled \gset
-- Prueba vencida sin que haya corrido el cron
-- Prueba vencida hace 4 días: ya pasó la gracia (3 días) → solo lectura.
update public.subscriptions set trial_ends_at = now() - interval '4 days' where org_id = :'org_expired';

-- Módulos
select ok(public.has_module(:'org_starter', 'queue'), 'Core activo en plan Inicial');
select ok(not public.has_module(:'org_starter', 'inventory'), 'Inicial: sin control de stock (es del Pro)');
select ok(not public.has_module(:'org_starter', 'commissions'), 'Inicial: sin comisiones (son del Pro)');
select ok(not public.has_module(:'org_starter', 'appointments'), 'Agenda (add-on) apagada en plan Inicial');
insert into public.org_modules (org_id, module_code, source) values (:'org_starter', 'appointments', 'addon');
select ok(public.has_module(:'org_starter', 'appointments'), 'Agenda activa al contratar el add-on');
select ok(public.has_module(:'org_trial', 'commissions') and public.has_module(:'org_trial', 'reports_advanced')
          and not public.has_module(:'org_trial', 'multi_branch'), 'En prueba: funciones del Pro (sin consolidado Multi)');
select ok(not public.has_module(:'org_canceled', 'queue'), 'Cancelado: nada');
select ok(public.has_module(:'org_expired', 'reports'), 'Vencido: el core se puede leer');
select ok(not public.has_module(:'org_expired', 'appointments'), 'Vencido: sin add-ons');

-- Límites
select is(public.org_limit(:'org_starter', 'max_staff'), 3, 'Inicial: 3 barberos');
select is(public.org_limit(:'org_starter', 'max_branches'), 1, 'Inicial: 1 sucursal');
select is(public.org_limit(:'org_trial', 'max_staff'), 3, 'En prueba: límites del Inicial (3 barberos)');
insert into public.org_limit_overrides (org_id, key, value) values (:'org_starter', 'max_branches', 2);
select is(public.org_limit(:'org_starter', 'max_branches'), 2, 'Sucursal extra (override) suma al límite');
delete from public.org_limit_overrides where org_id = :'org_starter';

-- Topes aplicados en la base (no solo en la UI)
select tests.authenticate_as(:'u_starter');
select throws_ok(
  format($$ insert into public.branches (org_id, name) values (%L, 'Segunda') $$, :'org_starter'),
  'P0001', 'Tu plan permite hasta 1 sucursal(es)', 'Inicial no crea una segunda sucursal');
select lives_ok(
  format($$ insert into public.staff (org_id, branch_id, display_name)
           select %L, %L, 'B' || g from generate_series(1, 3) g $$, :'org_starter', tests.branch_of(:'org_starter')),
  'Inicial agrega hasta 3 barberos');
select throws_ok(
  format($$ insert into public.staff (org_id, branch_id, display_name) values (%L, %L, 'Cuarto') $$,
         :'org_starter', tests.branch_of(:'org_starter')),
  'P0001', 'Tu plan permite hasta 3 barbero(s)', 'Inicial no agrega un cuarto barbero');
select lives_ok(
  format($$ update public.staff set active = false where org_id = %L and display_name = 'B1' $$, :'org_starter'),
  'Desactivar un barbero libera el cupo');

-- Solo lectura al vencer la prueba
select tests.authenticate_as(:'u_expired');
select is(public.org_can_write(:'org_expired'), false, 'Prueba vencida: solo lectura');
select throws_ok(
  format($$ insert into public.staff (org_id, branch_id, display_name) values (%L, %L, 'X') $$,
         :'org_expired', tests.branch_of(:'org_expired')),
  '42501', null, 'Prueba vencida: no puede cargar datos');

select * from finish();
rollback;
