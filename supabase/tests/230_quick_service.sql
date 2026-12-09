-- Atención rápida: atender en un toque, "sin espera", terminar y cobrar, registrar y cobrar; cobro del barbero.
begin;
select plan(30);

select tests.create_user('qs-owner@test.local') as owner \gset
select tests.create_user('qs-reception@test.local') as reception \gset
select tests.create_user('qs-ana@test.local') as u_ana \gset
select tests.create_user('qs-beto@test.local') as u_beto \gset
select tests.create_user('qs-otro@test.local') as otro \gset
select tests.create_org('qs-negocio', :'owner') as org \gset
select tests.create_org('qs-otro', :'otro') as org_otro \gset
select tests.branch_of(:'org') as branch \gset
select tests.branch_of(:'org_otro') as branch_otro \gset
select tests.add_member(:'org', :'reception', 'reception');
select tests.add_member(:'org', :'u_ana', 'barber', array[:'branch']::uuid[]);
select tests.add_member(:'org', :'u_beto', 'barber', array[:'branch']::uuid[]);
insert into public.staff (org_id, branch_id, user_id, display_name) values (:'org', :'branch', :'u_ana', 'Ana') returning id as ana \gset
insert into public.staff (org_id, branch_id, user_id, display_name) values (:'org', :'branch', :'u_beto', 'Beto') returning id as beto \gset
insert into public.services (org_id, name, price_gs) values (:'org', 'Corte', 50000) returning id as corte \gset
insert into public.products (org_id, name, price_gs, cost_gs) values (:'org', 'Pomada', 45000, 25000) returning id as pomada \gset
insert into public.stock_levels (org_id, branch_id, product_id, qty) values (:'org', :'branch', :'pomada', 5);

select tests.as_superuser();
select is((select barber_can_charge from public.org_settings where org_id = :'org'), true,
  'Negocio nuevo: el barbero puede cobrar (prendido por defecto)');
select ok(not exists (select 1 from public.plan_modules where module_code = 'barber_charge')
          and (select is_core from public.modules where code = 'barber_charge'),
  'El cobro del barbero está en todos los planes');

-- Sin caja abierta no se registra ni queda un turno suelto
select tests.authenticate_as(:'reception');
select throws_ok(format($$ select public.register_service(%L, gen_random_uuid(), %L,
  '[{"type":"service","id":"%s"}]', '[{"method":"cash","amount":50000}]') $$, :'branch', :'ana', :'corte'),
  'P0001', 'Abrí la caja para poder cobrar', 'Registrar exige caja abierta');
select is((select count(*)::int from public.visits where org_id = :'org'), 0, 'Y no deja turnos a medias');
select (public.open_cash(:'branch', 100000, 'Mañana') ->> 'id') as session \gset

-- Registrar y cobrar (mostrador): turno "sin espera" + venta
select gen_random_uuid() as req1 \gset
select public.register_service(:'branch', :'req1', :'ana',
  format('[{"type":"service","id":"%s"},{"type":"product","id":"%s"}]', :'corte', :'pomada')::jsonb,
  '[{"method":"cash","amount":95000,"tendered":100000}]') as r1 \gset
select is((:'r1'::jsonb ->> 'total_gs')::bigint, 95000::bigint, 'Registrar cobra servicio y producto');
select is((:'r1'::jsonb ->> 'change_gs')::bigint, 5000::bigint, 'Con vuelto');
select (:'r1'::jsonb ->> 'visit_id') as wv \gset
select results_eq(format($$ select source::text, status::text, served_by_staff_id, customer_name from public.visits where id = %L $$, :'wv'),
  format($$ values ('walk_in', 'done', %L::uuid, 'Cliente') $$, :'ana'),
  'Queda un turno real "sin espera", hecho, a nombre de Ana (sin nombre: "Cliente")');
select is((select count(*)::int from public.sale_items i join public.sales s on s.id = i.sale_id
           where s.visit_id = :'wv' and i.staff_id = :'ana'), 2, 'Los ítems quedan a nombre de quien atendió');
select is((public.register_service(:'branch', :'req1', :'ana', '[]', '[]') ->> 'repeated')::boolean, true,
  'Reintento con el mismo pedido: no cobra dos veces');
select is((select count(*)::int from public.visits where org_id = :'org'), 1, 'Ni crea otro turno');
select throws_ok(format($$ select public.register_service(%L, gen_random_uuid(), null,
  '[{"type":"service","id":"%s"}]', '[{"method":"cash","amount":50000}]') $$, :'branch', :'corte'),
  'P0001', 'Elegí quién hizo el servicio', 'Registrar pide el barbero');

-- El barbero registra lo suyo; no lo de otro
select tests.authenticate_as(:'u_ana');
select lives_ok(format($$ select public.register_service(%L, gen_random_uuid(), %L,
  '[{"type":"service","id":"%s"}]', '[{"method":"transfer","amount":50000}]', 'Carlos') $$, :'branch', :'ana', :'corte'),
  'Ana registra y cobra su corte');
select throws_ok(format($$ select public.register_service(%L, gen_random_uuid(), %L,
  '[{"type":"service","id":"%s"}]', '[{"method":"cash","amount":50000}]') $$, :'branch', :'beto', :'corte'),
  '42501', 'No tenés permiso para cobrar', 'Ana no registra a nombre de Beto');

-- Atender en un toque: llama y empieza; la TV y el cliente lo ven como "te llaman"
select tests.authenticate_as(:'reception');
select (public.create_visit(:'branch', 'Julio') ->> 'id') as v1 \gset
select tests.authenticate_as(:'u_ana');
select is(public.call_next(:'ana', true) ->> 'status', 'in_service', 'Ana atiende al siguiente de un toque');
select tests.as_superuser();
select is((select status::text from public.visits where id = :'v1'), 'in_service', 'Queda en atención');
select is(public.get_visit_status((select public_token from public.visits where id = :'v1')) ->> 'status', 'called',
  'El cliente ve "¡Te llaman!" apenas lo llamaron');
select is(jsonb_array_length(public.get_display_state((select display_token from public.branches where id = :'branch')) -> 'calling'), 1,
  'La TV lo anuncia como llamado');
select tests.authenticate_as(:'u_ana');
select lives_ok(format($$ select public.requeue_visit(%L) $$, :'v1'), 'Si no está, vuelve a la fila (aunque ya haya empezado)');
select is((select status::text from public.visits where id = :'v1'), 'waiting', 'Con su mismo número');
select public.call_next(:'ana', true);

-- Terminar y cobrar desde el celular
select gen_random_uuid() as req2 \gset
select is((public.finish_and_charge(:'v1', format('[{"service_id":"%s"}]', :'corte')::jsonb,
  '[{"method":"cash","amount":50000}]', :'req2') ->> 'total_gs')::bigint, 50000::bigint, 'Ana termina y cobra en un paso');
select is((select status::text from public.visits where id = :'v1'), 'done', 'El turno queda cobrado');
select is((public.finish_and_charge(:'v1', '[]', '[]', :'req2') ->> 'repeated')::boolean, true, 'Reintento: no cobra dos veces');

-- Con el cobro del barbero apagado, termina y lo envía a caja; no cobra
select tests.as_superuser();
update public.org_settings set barber_can_charge = false where org_id = :'org';
select tests.authenticate_as(:'reception');
select (public.create_visit(:'branch', 'Pedro') ->> 'id') as v2 \gset
select tests.authenticate_as(:'u_ana');
select public.call_next(:'ana', true);
select throws_ok(format($$ select public.finish_and_charge(%L, '[{"service_id":"%s"}]', '[{"method":"cash","amount":50000}]', gen_random_uuid()) $$, :'v2', :'corte'),
  '42501', 'No tenés permiso para cobrar', 'Sin permiso de cobro, no cobra');
select is((select status::text from public.visits where id = :'v2'), 'in_service', 'Y el turno no quedó terminado a medias');
select lives_ok(format($$ select public.finish_visit(%L, '[{"service_id":"%s"}]') $$, :'v2', :'corte'), 'Lo envía a caja como siempre');
select throws_ok(format($$ select public.complete_sale(%L, gen_random_uuid(), '[{"type":"service","id":"%s"}]', '[{"method":"cash","amount":50000}]', %L) $$,
  :'branch', :'corte', :'v2'), '42501', 'No tenés permiso para cobrar', 'Y no lo cobra desde el celular');

-- "Atender cliente" sin fila: el barbero queda atendiendo un turno "sin espera"
select is(public.start_walk_in(:'ana') ->> 'status', 'in_service', 'Atender cliente sin fila');
select throws_ok(format($$ select public.start_walk_in(%L) $$, :'ana'), 'P0001',
  'Terminá el turno actual antes de atender a otro', 'De a uno por vez');
select throws_ok(format($$ select public.start_walk_in(%L) $$, :'beto'), '42501', null, 'Ana no atiende por Beto');

-- Otro negocio no ve ni usa nada de esto
select tests.authenticate_as(:'otro');
select throws_ok(format($$ select public.register_service(%L, gen_random_uuid(), %L,
  '[{"type":"service","id":"%s"}]', '[{"method":"cash","amount":50000}]') $$, :'branch', :'ana', :'corte'),
  '42501', null, 'Otro negocio no registra en esta sucursal');

select * from finish();
rollback;
