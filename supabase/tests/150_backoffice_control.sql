-- Backoffice: vencimientos sin perder días, anular pagos, límites, funciones, notas y permisos.
begin;
select plan(63);

select tests.create_user('bc-owner@test.local') as owner \gset
select tests.create_user('bc-admin@test.local') as admin \gset
insert into public.platform_admins (user_id) values (:'admin');
select (now() at time zone 'America/Asuncion')::date as hoy \gset

-- Vence a las 00:00 de Asunción, N días después de hoy.
create function pg_temp.en(_dias int) returns timestamptz language sql as $$
  select ((now() at time zone 'America/Asuncion')::date + _dias)::timestamp at time zone 'America/Asuncion' $$;
create function pg_temp.vence(_org uuid) returns int language sql as $$
  select (public.subscription_ends_at(_org) at time zone 'America/Asuncion')::date - (now() at time zone 'America/Asuncion')::date $$;

select tests.create_org('bc-susp', :'owner', 'active', 'starter') as susp \gset
select tests.create_org('bc-cambio', :'owner', 'active', 'starter') as cambio \gset
select tests.create_org('bc-pago', :'owner') as pago \gset
select tests.create_org('bc-dias', :'owner') as dias \gset
update public.subscriptions set current_period_end = pg_temp.en(20) where org_id in (:'susp', :'cambio');
update public.subscriptions set trial_ends_at = pg_temp.en(5) where org_id in (:'pago', :'dias');
select price_gs as p_starter from public.plans where code = 'starter' \gset
select price_gs as p_pro from public.plans where code = 'pro' \gset
select ceil(20::numeric * :p_starter / :p_pro)::int as conv \gset

-- Permisos: un dueño no usa nada del backoffice ni lee lo interno
select tests.authenticate_as(:'owner');
select throws_ok(format($$ select public.bo_org_detail(%L) $$, :'susp'), '42501', null, 'Dueño: sin ficha');
select throws_ok(format($$ select public.bo_preview_period(%L, 'pro', 1) $$, :'susp'), '42501', null, 'Dueño: sin vista previa');
select throws_ok(format($$ select public.bo_adjust_days(%L, 30, 'Gratis') $$, :'susp'), '42501', null, 'Dueño: no se regala días');
select throws_ok(format($$ select public.bo_change_plan(%L, 'multi', 'Gratis') $$, :'susp'), '42501', null, 'Dueño: no se cambia el plan');
select throws_ok(format($$ select public.bo_reactivate(%L) $$, :'susp'), '42501', null, 'Dueño: no se reactiva');
select throws_ok(format($$ select public.bo_set_limit(%L, 'max_staff', 50) $$, :'susp'), '42501', null, 'Dueño: no se amplía límites');
select throws_ok(format($$ select public.bo_set_module(%L, 'commissions', true) $$, :'susp'), '42501', null, 'Dueño: no se habilita funciones');
select throws_ok(format($$ select public.bo_update_org(%L, 'Otro', null) $$, :'susp'), '42501', null, 'Dueño: no usa la edición interna');
select throws_ok(format($$ select public.bo_add_note(%L, 'Nota') $$, :'susp'), '42501', null, 'Dueño: no agrega notas');
select throws_ok(format($$ select public.bo_set_next_contact(%L, null, null) $$, :'susp'), '42501', null, 'Dueño: no agenda contactos');
select throws_ok(format($$ select public.bo_dismiss_request(%L) $$, :'susp'), '42501', null, 'Dueño: no descarta pedidos desde el backoffice');
select throws_ok($$ select public.bo_hide_note(gen_random_uuid()) $$, '42501', null, 'Dueño: no oculta notas');
select throws_ok($$ select public.bo_request_recovery(gen_random_uuid()) $$, '42501', null, 'Dueño: no pide correos ajenos');
select throws_ok($$ select public.bo_void_payment(gen_random_uuid(), 'Motivo', false) $$, '42501', null, 'Dueño: no anula pagos');
select throws_ok($$ select * from public.platform_notes $$, '42501', null, 'Las notas internas no se leen por API');
select throws_ok($$ select * from public.platform_accounts $$, '42501', null, 'El seguimiento interno tampoco');

-- Suspender y reactivar: no se pierden días
select tests.authenticate_as(:'admin');
select public.bo_suspend(:'susp', 'Abuso');
select is(public.subscription_phase(:'susp'), 'canceled', 'Suspendida: sin acceso');
select throws_ok(format($$ select public.bo_suspend(%L, 'Otra vez') $$, :'susp'), 'P0001', 'Ese negocio ya está suspendido', 'No se suspende dos veces');
select tests.as_superuser();
update public.subscriptions set suspended_at = suspended_at - interval '6 days' where org_id = :'susp';
select tests.authenticate_as(:'admin');
select is(public.bo_org_detail(:'susp') ->> 'suspend_reason', 'Abuso', 'La ficha muestra el motivo');
select throws_ok(format($$ select public.bo_adjust_days(%L, -1, 'Prueba') $$, :'susp'), 'P0001', null, 'Suspendida: no se le quitan días');
select throws_ok(format($$ select public.bo_change_plan(%L, 'pro', 'Prueba') $$, :'susp'), 'P0001', null, 'Suspendida: primero se reactiva');
select public.bo_reactivate(:'susp');
select is(public.subscription_phase(:'susp'), 'active', 'Reactivada: vuelve a operar');
select tests.as_superuser();
select is(pg_temp.vence(:'susp'), 26, 'Y recupera los 6 días que estuvo suspendida');
update public.subscriptions set current_period_end = pg_temp.en(20) where org_id = :'susp';
select tests.authenticate_as(:'admin');
select public.bo_suspend(:'susp', 'No respondía');
select public.bo_register_payment(:'susp', 'starter', 1, 99000);
select tests.as_superuser();
select is(public.subscription_ends_at(:'susp'),
  ((:'hoy'::date + 20 + interval '1 month')::date)::timestamp at time zone 'America/Asuncion', 'Pagar estando suspendida suma a los 20 días que tenía');
update public.subscriptions set status = 'canceled', suspended_at = now(), current_period_end = now() - interval '1 day' where org_id = :'susp';
select tests.authenticate_as(:'admin');
select throws_ok(format($$ select public.bo_reactivate(%L) $$, :'susp'), 'P0001',
  'Ya estaba vencido cuando lo suspendiste: registrá un pago o dale días para reactivarlo', 'Vencida: reactivar no regala acceso');

-- Cambio de plan: convierte los días y coincide con la vista previa
select public.bo_preview_period(:'cambio', 'pro') as prev \gset
select is((:'prev'::jsonb ->> 'remaining_days')::int, 20, 'Vista previa: le quedan 20 días');
select is((:'prev'::jsonb ->> 'converted_days')::int, :conv, 'Convertidos por precio, redondeados a favor del cliente');
select is(public.bo_org_detail(:'cambio') ->> 'plan_code', 'starter', 'La vista previa no cambia nada');
select throws_ok(format($$ select public.bo_change_plan(%L, 'pro', 'Quiere comisiones', now()) $$, :'cambio'), 'P0001',
  'La cuenta cambió mientras tanto. Revisá la nueva fecha y confirmá de nuevo.', 'Si la fecha no es la que se mostró, no cambia nada');
select public.bo_change_plan(:'cambio', 'pro', 'Quiere comisiones', (:'prev'::jsonb ->> 'ends_at')::timestamptz);
select tests.as_superuser();
select is(pg_temp.vence(:'cambio'), :conv, 'El cambio aplica justo la fecha mostrada');
select is((select plan_code from public.subscriptions where org_id = :'cambio'), 'pro', 'Y el plan nuevo');
select tests.authenticate_as(:'admin');
select throws_ok(format($$ select public.bo_change_plan(%L, 'pro', 'Otra vez') $$, :'cambio'), 'P0001', null, 'No se cambia al mismo plan');
select throws_ok(format($$ select public.bo_change_plan(%L, 'pro', 'En prueba') $$, :'dias'), 'P0001', null, 'En prueba no hay plan para cambiar');
select tests.as_superuser();
update public.subscriptions set plan_code = 'starter', current_period_end = pg_temp.en(20) where org_id = :'cambio';
select tests.authenticate_as(:'admin');
select public.bo_register_payment(:'cambio', 'pro', 1, 199000);
select tests.as_superuser();
select is(public.subscription_ends_at(:'cambio'),
  ((:'hoy'::date + :conv + interval '1 month')::date)::timestamp at time zone 'America/Asuncion', 'Pagar otro plan conserva los días, convertidos');

-- Días
select tests.authenticate_as(:'admin');
select public.bo_extend_trial(:'dias', 7);
select tests.as_superuser();
select is(pg_temp.vence(:'dias'), 12, 'Extender 7 días suma 7 (antes sumaba 6)');
select tests.authenticate_as(:'admin');
select public.bo_adjust_days(:'dias', -2, 'Me pasé');
select tests.as_superuser();
select is(pg_temp.vence(:'dias'), 10, 'Se pueden quitar días');
select tests.authenticate_as(:'admin');
select throws_ok(format($$ select public.bo_adjust_days(%L, -11, 'Demasiados') $$, :'dias'), 'P0001',
  'No podés quitar tantos días: le quedan 10', 'Pero no más de los que quedan');
select throws_ok(format($$ select public.bo_adjust_days(%L, 3, '') $$, :'dias'), 'P0001', 'Escribí el motivo', 'Pide motivo');
select throws_ok(format($$ select public.bo_adjust_days(%L, 0, 'Nada') $$, :'dias'), 'P0001', null, 'Cero días no es un ajuste');
select (public.bo_preview_period(:'dias', null, 0, 3) ->> 'ends_at') as fin3 \gset
select public.bo_adjust_days(:'dias', 3, 'Cortesía', :'fin3');
select throws_ok(format($$ select public.bo_adjust_days(%L, 3, 'Cortesía', %L) $$, :'dias', :'fin3'), 'P0001', null, 'Doble toque: no suma dos veces');
select tests.as_superuser();
update public.subscriptions set status = 'canceled', trial_ends_at = now() - interval '30 days' where org_id = :'dias';
select tests.authenticate_as(:'admin');
select public.bo_adjust_days(:'dias', 5, 'Vuelve a probar');
select is(public.subscription_phase(:'dias'), 'trial', 'Dar días a una cancelada la reactiva');
select tests.as_superuser();
select is(pg_temp.vence(:'dias'), 5, '… contando desde hoy');

-- Anular pagos
select tests.authenticate_as(:'owner');
select public.request_plan(:'pago', 'pro');
select tests.authenticate_as(:'admin');
select (public.bo_register_payment(:'pago', 'pro', 1, 199000) ->> 'id') as pay1 \gset
select throws_ok(format($$ select public.bo_void_payment(%L, 'x', true) $$, :'pay1'), 'P0001', 'Escribí el motivo', 'Anular pide motivo');
select is((public.bo_void_payment(:'pay1', 'Era de otro negocio', true) ->> 'restored')::boolean, true, 'Fue el último cambio: vuelve atrás');
select tests.as_superuser();
select results_eq(format($$ select plan_code, status::text, requested_plan_code from public.subscriptions where org_id = %L $$, :'pago'),
  $$ values (null::text, 'trialing', 'pro') $$, 'Queda como estaba: en prueba y con su pedido');
select is(pg_temp.vence(:'pago'), 5, '… y con los mismos días de prueba');
select tests.authenticate_as(:'admin');
select throws_ok(format($$ select public.bo_void_payment(%L, 'Otra vez', false) $$, :'pay1'), 'P0001', 'Ese pago ya está anulado', 'No se anula dos veces');
select (public.bo_register_payment(:'pago', 'starter', 1, 99000) ->> 'id') as pay2 \gset
select public.bo_adjust_days(:'pago', 3, 'Cortesía');
select throws_ok(format($$ select public.bo_void_payment(%L, 'Duplicado', true) $$, :'pay2'), 'P0001',
  'La cuenta cambió mientras tanto. Revisá y confirmá de nuevo.', 'Si ya no puede volver atrás, avisa en vez de sorprender');
select is((public.bo_void_payment(:'pay2', 'Duplicado', false) ->> 'restored')::boolean, false, 'Con cambios posteriores no toca el vencimiento');
select is(public.subscription_phase(:'pago'), 'active', '… la cuenta sigue igual');

-- Pago A, pago B y quitar los días de B: A parece el último, pero B sigue valiendo
select (public.bo_register_payment(:'pago', 'starter', 1, 99000) ->> 'id') as pay_a \gset
select (public.bo_register_payment(:'pago', 'starter', 1, 99000) ->> 'id') as pay_b \gset
select tests.as_superuser();
update public.platform_payments set paid_at = paid_at - interval '1 hour' where id = :'pay_a';
update public.subscriptions set current_period_end = (select period_end from public.platform_payments where id = :'pay_a') where org_id = :'pago';
select is(private.payment_is_last_change(:'pay_a'), false, 'Nunca vuelve atrás salteando un pago posterior válido');
select is((select count(*)::int from public.platform_payments where org_id = :'pago' and voided_at is not null), 2, 'Los anulados no se borran');
select tests.authenticate_as(:'owner');
select is((select count(*)::int from public.platform_payments where org_id = :'pago'), 2, 'El dueño solo ve los pagos válidos');
select throws_ok($$ select note from public.platform_payments $$, '42501', null, '… sin las notas internas');
select is_empty($$ select 1 from public.audit_log where action like 'bo.%' $$, '… ni lo que hace el equipo de Glød');

-- Límites: ampliar nunca deja con menos al subir de plan
select tests.authenticate_as(:'admin');
select throws_ok(format($$ select public.bo_set_limit(%L, 'max_staff', 1) $$, :'dias'), 'P0001', null, 'Un ajuste no puede dar menos que el plan');
select public.bo_set_limit(:'dias', 'max_staff', 5);
select is(public.org_limit(:'dias', 'max_staff'), 5, 'Inicial ampliado a 5 barberos');
select public.bo_register_payment(:'dias', 'pro', 1, 199000);
select is(public.org_limit(:'dias', 'max_staff'), 10, 'Al pasar a Pro tiene 10, no 5');

-- Funciones, datos, notas y soporte
select public.bo_set_module(:'susp', 'inventory', true);
select is((select (m ->> 'manual')::boolean from jsonb_array_elements(public.bo_org_detail(:'susp') -> 'modules') m where m ->> 'code' = 'inventory'),
  true, 'Función habilitada a mano');
select public.bo_update_org(:'susp', 'Barbería Nueva', '0981 123 456');
select is(public.bo_org_detail(:'susp') ->> 'contact_phone', '595981123456', 'El celular queda listo para WhatsApp');
select public.bo_add_note(:'susp', 'Llamar el lunes') as nota \gset
select public.bo_hide_note(:'nota');
select is(jsonb_array_length(public.bo_org_detail(:'susp') -> 'notes'), 0, 'La nota quitada no se muestra');
select is(public.bo_request_recovery((public.bo_org_detail(:'susp') -> 'members' -> 0 ->> 'id')::uuid), 'bc-owner@test.local',
  'El enlace de clave nueva va solo a un usuario del negocio');
select ok(public.bo_org_detail(:'susp')::text !~ 'total_gs|customer_name|customer_phone', 'La ficha no muestra facturación ni clientes del local');

select * from finish();
rollback;
