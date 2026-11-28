-- Corregir turnos e historial por día.
begin;
select plan(12);

select tests.create_user('qe-owner@test.local') as owner \gset
select tests.create_user('qe-reception@test.local') as reception \gset
select tests.create_user('qe-barber@test.local') as u_barber \gset
select tests.create_user('qe-otro@test.local') as otro \gset
select tests.create_org('qe-negocio', :'owner') as org \gset
select tests.create_org('qe-otro', :'otro') as org_otro \gset
select tests.branch_of(:'org') as branch \gset
select tests.add_member(:'org', :'reception', 'reception');
select tests.add_member(:'org', :'u_barber', 'barber', array[:'branch']::uuid[]);
insert into public.staff (org_id, branch_id, user_id, display_name) values (:'org', :'branch', :'u_barber', 'Ana') returning id as ana \gset
insert into public.services (org_id, name, price_gs) values (:'org', 'Barba', 30000) returning id as barba \gset

select tests.authenticate_as(:'reception');
select (public.create_visit(:'branch', 'Jualio') ->> 'id') as v1 \gset
select is(public.update_visit(:'v1', 'Julio', '0981 222 333', :'ana', :'barba') ->> 'customer_name', 'Julio', 'Recepción corrige el nombre');
select ok((select requested_staff_id = :'ana' and estimated_service_id = :'barba' from public.visits where id = :'v1'),
  'Y le asigna barbero y servicio');
select throws_ok(format($$ select public.update_visit(%L, '  ', null, null, null) $$, :'v1'), 'P0001', 'Ingresá el nombre del cliente', 'Nombre obligatorio');

-- Una vez llamado: solo el nombre
select tests.authenticate_as(:'u_barber');
select public.call_next(:'ana');
select tests.authenticate_as(:'reception');
select throws_ok(format($$ select public.update_visit(%L, 'Julio', null, null, %L) $$, :'v1', :'barba'), 'P0001',
  'El barbero y el servicio solo se cambian mientras espera', 'Llamado: no cambia barbero');
select lives_ok(format($$ select public.update_visit(%L, 'Julio B.', '0981222333', %L, %L) $$, :'v1', :'ana', :'barba'), 'Llamado: sí corrige el nombre');

select tests.authenticate_as(:'u_barber');
select throws_ok(format($$ select public.update_visit(%L, 'X', null, %L, %L) $$, :'v1', :'ana', :'barba'), '42501', null, 'El barbero no corrige turnos');

-- Terminado: ya no
select public.start_visit(:'v1');
select public.finish_visit(:'v1', jsonb_build_array(jsonb_build_object('service_id', :'barba')));
select tests.authenticate_as(:'reception');
select throws_ok(format($$ select public.update_visit(%L, 'Otro', null, %L, %L) $$, :'v1', :'ana', :'barba'), 'P0001',
  'Ese turno ya terminó: no se puede corregir', 'Terminado: no se corrige');
select tests.as_superuser();
select ok((select count(*) from public.audit_log where entity_id = :'v1' and action = 'visit.updated') = 2, 'Cada corrección queda en la auditoría');
select tests.authenticate_as(:'reception');

-- Historial
select (public.create_visit(:'branch', 'Se fue') ->> 'id') as v2 \gset
select public.cancel_visit(:'v2');
select is(jsonb_array_length(public.get_queue_day(:'branch', public.branch_service_date(:'branch'))), 2, 'El historial del día trae todos los turnos');
select is((select x ->> 'status' from jsonb_array_elements(public.get_queue_day(:'branch', public.branch_service_date(:'branch'))) x
           where x ->> 'customer_name' = 'Se fue'), 'cancelled', 'Con su estado');
select is(public.get_queue_day(:'branch', public.branch_service_date(:'branch') - 1), '[]'::jsonb, 'Ayer: vacío');
select tests.authenticate_as(:'otro');
select is(public.get_queue_day(:'branch', public.branch_service_date(:'branch')), '[]'::jsonb, 'Otro negocio no ve el historial');

select * from finish();
rollback;
