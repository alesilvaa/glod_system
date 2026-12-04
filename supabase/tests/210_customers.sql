-- Clientes: celular único por negocio, vínculo desde mostrador/QR/corrección, búsqueda, ficha,
-- borrado de datos y privacidad (el barbero no ve celulares).
begin;
select plan(38);

select tests.create_user('cu-owner@test.local') as owner \gset
select tests.create_user('cu-manager@test.local') as manager \gset
select tests.create_user('cu-reception@test.local') as reception \gset
select tests.create_user('cu-barber@test.local') as u_barber \gset
select tests.create_user('cu-otro@test.local') as otro \gset
select tests.create_org('cu-negocio', :'owner') as org \gset
select tests.create_org('cu-otro', :'otro') as org_otro \gset
select tests.branch_of(:'org') as branch \gset
select tests.branch_of(:'org_otro') as branch_otro \gset
select tests.add_member(:'org', :'manager', 'manager');
select tests.add_member(:'org', :'reception', 'reception');
select tests.add_member(:'org', :'u_barber', 'barber', array[:'branch']::uuid[]);
insert into public.staff (org_id, branch_id, user_id, display_name) values (:'org', :'branch', :'u_barber', 'Gustavo') returning id as gus \gset

-- Normalización
select results_eq($$ select private.normalize_phone(x) from unnest(array['0981 111-222', '+595 981 111222', '981111222', '00595981111222', '021 123 456', '']) x $$,
  $$ values ('595981111222'), ('595981111222'), ('595981111222'), ('595981111222'), ('59521123456'), (null::text) $$,
  'Distintas formas de escribir el mismo celular dan el mismo número');

-- Dar número con celular crea el cliente; otro formato del mismo número lo reconoce
select tests.authenticate_as(:'reception');
select (public.create_visit(:'branch', 'Julio Benítez', '0981 111-222') ->> 'id') as v1 \gset
select (select customer_id from public.visits where id = :'v1') as julio \gset
select isnt(:'julio'::uuid, null::uuid, 'Con celular queda como cliente');
select results_eq(format($$ select name, phone, source::text from public.customers where id = %L $$, :'julio'),
  $$ values ('Julio Benítez', '595981111222', 'counter') $$, 'Con el celular normalizado');
select (public.create_visit(:'branch', 'Julito', '+595981111222') ->> 'id') as v2 \gset
select is((select customer_id from public.visits where id = :'v2'), :'julio'::uuid, 'El mismo celular escrito distinto es el mismo cliente');
select is((select name from public.customers where id = :'julio'), 'Julio Benítez', 'El nombre guardado no cambia por lo que se escriba en un turno');
select is((select customer_name from public.visits where id = :'v2'), 'Julito', '… y el turno conserva lo que se escribió');
select is((select count(*)::int from public.customers where org_id = :'org'), 1, 'Sin duplicados');
select (public.create_visit(:'branch', 'Sin celular') ->> 'id') as v3 \gset
select is((select customer_id from public.visits where id = :'v3'), null, 'Sin celular queda solo como turno');

-- Elegir el cliente en la búsqueda
select (public.create_visit(:'branch', '', null, null, null, :'julio') ->> 'id') as v4 \gset
select results_eq(format($$ select customer_name, customer_id from public.visits where id = %L $$, :'v4'),
  format($$ values ('Julio Benítez', %L::uuid) $$, :'julio'), 'Elegido de la búsqueda: usa su nombre y su celular');
select throws_ok(format($$ select public.create_visit(%L, 'X', null, null, null, gen_random_uuid()) $$, :'branch'), 'P0001',
  'Ese cliente no existe', 'No se puede usar un cliente que no existe');

-- QR: un número activo por cliente, aunque escriba el celular de otra forma
set local role service_role;
select throws_ok($$ select public.public_create_visit('cu-negocio', (select id from public.branches where org_id = (select id from public.organizations where slug = 'cu-negocio')), 'Julio', '981-111-222', null, 'ip-cu', 'dev-cu0') $$,
  'P0001', 'Ya tenés un número activo con ese celular', 'Un número activo por cliente, aunque escriba el celular distinto');
select tests.as_superuser();
update public.visits set status = 'done', served_by_staff_id = :'gus' where customer_id = :'julio';

-- QR: vincula sin cambiar el nombre guardado
set local role service_role;
select (public.public_create_visit('cu-negocio', :'branch', 'Impostor', '0981111222', null, 'ip-cu', 'dev-cu') ->> 'public_token') as tok \gset
select tests.as_superuser();
select is((select customer_id from public.visits where public_token = :'tok'), :'julio'::uuid, 'Por QR se reconoce al cliente por su celular');
select is((select name from public.customers where id = :'julio'), 'Julio Benítez', '… sin que el público pueda cambiar su nombre');
set local role service_role;
select (public.public_create_visit('cu-negocio', :'branch', 'Ana Nueva', '0982 333 444', null, 'ip-cu', 'dev-cu2') ->> 'public_token') as tok2 \gset
select tests.as_superuser();
select is((select c.source::text from public.customers c join public.visits v on v.customer_id = c.id where v.public_token = :'tok2'), 'qr',
  'Un celular nuevo por QR crea el cliente (origen QR)');

-- Corregir el celular de un turno lo vuelve a vincular
select tests.authenticate_as(:'reception');
select public.update_visit(:'v3', 'Sin celular', '0983 555 666', null, null);
select isnt((select customer_id from public.visits where id = :'v3'), null, 'Al agregar el celular, el turno queda vinculado');
select public.update_visit(:'v3', 'Sin celular', '', null, null);
select is((select customer_id from public.visits where id = :'v3'), null, 'Al borrarlo, se desvincula');

-- Búsqueda y números
select tests.as_superuser();
update public.visits set status = 'done', served_by_staff_id = :'gus' where id in (:'v1', :'v2');
select tests.authenticate_as(:'reception');
select is(jsonb_array_length(public.search_customers(:'org', 'julio benitez')), 1, 'Busca por nombre sin acentos');
select is(public.search_customers(:'org', '0981 111') -> 0 ->> 'id', :'julio', 'Y por celular, con el 0 adelante');
select is((public.search_customers(:'org', 'julio') -> 0 ->> 'visits')::int, 4, 'Cuenta sus visitas');
select is(public.search_customers(:'org', 'julio') -> 0 ->> 'usual_staff', 'Gustavo', 'Y su barbero habitual');
select is(public.search_customers(:'org', 'j'), '[]'::jsonb, 'Con una sola letra no busca');

-- Crear, editar y no duplicar
select public.save_customer(:'org', null, 'María López', '0984 777 888', 'Corte 2 a los costados') as maria \gset
select results_eq(format($$ select name, phone, notes, source::text from public.customers where id = %L $$, :'maria'),
  $$ values ('María López', '595984777888', 'Corte 2 a los costados', 'manual') $$, 'Se crea a mano con notas');
select throws_ok(format($$ select public.save_customer(%L, null, 'Otro', '981 111 222', null) $$, :'org'), 'P0001',
  'Ese celular ya es de Julio Benítez', 'Un celular repetido avisa de quién es');
select throws_ok(format($$ select public.save_customer(%L, %L, 'María López', '0981111222', null) $$, :'org', :'maria'), 'P0001',
  'Ese celular ya es de Julio Benítez', 'Tampoco al editar');
select throws_ok(format($$ select public.save_customer(%L, null, 'Sin número', '', null) $$, :'org'), 'P0001',
  'Ingresá un celular válido (ej. 0981 123 456)', 'El celular es obligatorio');
select lives_ok(format($$ select public.save_customer(%L, %L, 'María José López', '0984777888', null) $$, :'org', :'maria'), 'Se edita');
select is(jsonb_array_length(public.list_customers(:'org')), 4, 'La lista tiene a los cuatro clientes');
select is(jsonb_array_length(public.get_customer(:'julio') -> 'history'), 4, 'La ficha trae su historial');

-- Mismo celular en otro negocio: es otro cliente (y no se ven entre sí)
select tests.authenticate_as(:'otro');
select lives_ok(format($$ select public.save_customer(%L, null, 'Julio', '0981111222', null) $$, :'org_otro'), 'Otro negocio puede tener el mismo celular');
select throws_ok(format($$ select public.get_customer(%L) $$, :'julio'), '42501', null, 'Pero no ve los clientes ajenos');
select is_empty(format($$ select 1 from public.customers where org_id = %L $$, :'org'), 'Ni por la tabla');

-- Privacidad: el barbero no ve clientes ni celulares
select tests.authenticate_as(:'u_barber');
select is_empty($$ select 1 from public.customers $$, 'El barbero no ve la lista de clientes');
select throws_ok($$ select customer_phone from public.visits $$, '42501', null, 'Ni los celulares de los turnos');
select ok((select count(*) from public.visits) > 0, 'Pero sí ve la fila');
select throws_ok(format($$ select public.get_visit_contact(%L) $$, :'v1'), '42501', null, 'Ni por la función del mostrador');

-- Borrar los datos de un cliente
select tests.authenticate_as(:'reception');
select throws_ok(format($$ select public.forget_customer(%L, 'Lo pidió') $$, :'julio'), '42501', null, 'El cajero no borra datos');
select tests.authenticate_as(:'manager');
select public.forget_customer(:'julio', 'Lo pidió por WhatsApp');
select tests.as_superuser();
select results_eq(format($$ select distinct customer_name, customer_phone from public.visits where customer_id = %L $$, :'julio'),
  $$ values ('Cliente borrado', null::text) $$, 'Sus turnos quedan anónimos');
select ok((select diff::text from public.audit_log where action = 'customer.forgotten') !~ 'Julio|0981|595981', 'La auditoría no guarda sus datos');

select * from finish();
rollback;
