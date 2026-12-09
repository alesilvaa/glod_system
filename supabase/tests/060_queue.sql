-- Fila: numeración diaria, orden de llegada, barbero pedido, transiciones y permisos.
begin;
select plan(34);

select tests.create_user('q-owner@test.local') as owner \gset
select tests.create_user('q-reception@test.local') as reception \gset
select tests.create_user('q-ana@test.local') as u_ana \gset
select tests.create_user('q-beto@test.local') as u_beto \gset
select tests.create_user('q-otro@test.local') as otro \gset
select tests.create_org('q-negocio', :'owner') as org \gset
select tests.create_org('q-otro', :'otro') as org_otro \gset
select tests.branch_of(:'org') as branch \gset
select tests.branch_of(:'org_otro') as branch_otro \gset
insert into public.branches (org_id, name) values (:'org', 'Segunda') returning id as branch2 \gset
select tests.add_member(:'org', :'reception', 'reception');
select tests.add_member(:'org', :'u_ana', 'barber', array[:'branch']::uuid[]);
select tests.add_member(:'org', :'u_beto', 'barber', array[:'branch']::uuid[]);
insert into public.staff (org_id, branch_id, user_id, display_name) values (:'org', :'branch', :'u_ana', 'Ana') returning id as ana \gset
insert into public.staff (org_id, branch_id, user_id, display_name) values (:'org', :'branch', :'u_beto', 'Beto') returning id as beto \gset
insert into public.services (org_id, name, price_gs) values (:'org', 'Corte', 50000) returning id as corte \gset
-- Un turno de AYER que quedó esperando: no debe aparecer ni ser llamado hoy.
insert into public.visits (org_id, branch_id, service_date, ticket_no, customer_name)
values (:'org', :'branch', public.branch_service_date(:'branch') - 1, 1, 'De ayer');
insert into public.queue_counters (org_id, branch_id, service_date, last_no)
values (:'org', :'branch', public.branch_service_date(:'branch') - 1, 50);

-- Numeración
select tests.authenticate_as(:'reception');
select is((public.create_visit(:'branch', 'Uno', null, :'beto') ->> 'ticket_no')::int, 1, 'Hoy arranca en #1 (el contador de ayer no cuenta)');
select is((public.create_visit(:'branch', 'Dos') ->> 'ticket_no')::int, 2, 'Sigue #2');
select is((public.create_visit(:'branch', 'Tres', '0981 442-190', :'ana', :'corte') ->> 'ticket_no')::int, 3, 'Sigue #3');
select is((public.create_visit(:'branch2', 'Otra sucursal') ->> 'ticket_no')::int, 1, 'Cada sucursal tiene su numeración');
select is(public.get_visit_contact((select id from public.visits where customer_name = 'Tres')) ->> 'customer_phone', '595981442190',
  'El celular se guarda normalizado (595…), y el mostrador lo puede leer');
select throws_ok($$ select public.create_visit(null::uuid, 'X') $$, '42501', null, 'Sin sucursal no hay número');
select throws_ok(format($$ select public.create_visit(%L, '   ') $$, :'branch'), 'P0001', 'Ingresá el nombre del cliente', 'Nombre obligatorio');
select throws_ok(format($$ select public.create_visit(%L, 'X', '12') $$, :'branch'), 'P0001', 'El celular no es válido', 'Celular válido');
select throws_ok(format($$ select public.create_visit(%L, 'X', null, %L) $$, :'branch2', :'ana'), 'P0001',
  'Ese barbero no atiende en esta sucursal', 'El barbero pedido tiene que ser de la sucursal');
select throws_ok($$ insert into public.visits (org_id, branch_id, service_date, ticket_no, customer_name)
  values (gen_random_uuid(), gen_random_uuid(), current_date, 99, 'Directo') $$, '42501', null, 'No se insertan visitas directo');

-- El barbero no da números ni cancela
select tests.authenticate_as(:'u_ana');
select throws_ok(format($$ select public.create_visit(%L, 'X') $$, :'branch'), '42501', null, 'El barbero no da números');
select results_eq(
  format($$ select count(*)::int from jsonb_array_elements(public.get_queue(%L) -> 'visits') $$, :'branch'),
  array[3], 'El barbero ve la fila de hoy (sin la de ayer)');

-- Orden de llegada respetando el barbero pedido: #1 pidió a Beto, #2 cualquiera, #3 pidió a Ana
select is((public.call_next(:'ana') ->> 'ticket_no')::int, 2, 'Ana llama: saltea a quien pidió a Beto y toma el #2');
select throws_ok(format($$ select public.call_next(%L) $$, :'ana'), 'P0001',
  'Terminá el turno actual antes de llamar a otro', 'No llama a otro mientras tiene uno');
select throws_ok(format($$ select public.call_next(%L) $$, :'beto'), '42501', null, 'Ana no llama por Beto');
select is((select status::text from public.staff where id = :'ana'), 'busy', 'Ana queda atendiendo');

select v.id as v2 from public.visits v where v.customer_name = 'Dos' \gset
select throws_ok(format($$ select public.finish_visit(%L, '[]') $$, :'v2'), 'P0001', 'Ese turno no está en atención', 'No termina sin empezar');
select lives_ok(format($$ select public.start_visit(%L) $$, :'v2'), 'Ana empieza');
select throws_ok(format($$ select public.finish_visit(%L, '[]') $$, :'v2'), 'P0001', 'Cargá al menos un servicio', 'Termina con al menos un servicio');
select is(
  public.finish_visit(:'v2', jsonb_build_array(jsonb_build_object('service_id', :'corte'))) ->> 'status',
  'pending_payment', 'Al terminar queda pendiente de cobro');
select results_eq(format($$ select count(*)::int from public.visit_items where visit_id = %L $$, :'v2'), array[1], 'Quedó cargado el servicio');
select is((select status::text from public.staff where id = :'ana'), 'available', 'Ana queda disponible');

select is((public.call_next(:'ana') ->> 'ticket_no')::int, 3, 'Ana llama al #3, que la pidió a ella');
select v.id as v3 from public.visits v where v.customer_name = 'Tres' \gset
select is(public.requeue_visit(:'v3') ->> 'status', 'waiting', 'Si no aparece vuelve a la fila');
select is((select ticket_no from public.visits where id = :'v3'), 3, 'Conserva su número');
select is((public.call_next(:'ana') ->> 'ticket_no')::int, 3, 'Y vuelve a ser el siguiente de Ana');
select is(public.mark_no_show(:'v3') ->> 'status', 'no_show', 'No vino');
select is(public.call_next(:'ana'), null, 'Sin más turnos para Ana: devuelve vacío');

select tests.authenticate_as(:'u_beto');
select is((public.call_next(:'beto') ->> 'ticket_no')::int, 1, 'Beto llama al #1 que lo pidió');

-- Se retiró y deshacer (recepción)
select tests.authenticate_as(:'reception');
select (public.create_visit(:'branch', 'Cuatro') ->> 'id') as v4 \gset
select is(public.cancel_visit(:'v4') ->> 'status', 'cancelled', 'Recepción marca que se retiró');
select is(public.undo_cancel_visit(:'v4') ->> 'status', 'waiting', 'Y lo puede deshacer');
select tests.authenticate_as(:'u_ana');
select throws_ok(format($$ select public.cancel_visit(%L) $$, :'v4'), '42501', null, 'El barbero no cancela turnos');

-- Aislamiento entre negocios
select tests.authenticate_as(:'otro');
select is(public.get_queue(:'branch'), null, 'Otro negocio no ve la fila');
select throws_ok(format($$ select public.create_visit(%L, 'Intruso') $$, :'branch'), '42501', null, 'Otro negocio no da números');

select * from finish();
rollback;
