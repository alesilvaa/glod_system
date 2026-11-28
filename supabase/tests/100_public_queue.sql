-- Páginas públicas: sin teléfonos, solo por slug/token, QR on/off, límites anti-abuso, cancelación.
begin;
select plan(24);

select tests.create_user('p-owner@test.local') as owner \gset
select tests.create_org('p-barberia', :'owner') as org \gset
select tests.branch_of(:'org') as branch \gset
insert into public.staff (org_id, branch_id, display_name, chair_label) values (:'org', :'branch', 'Gustavo', 'Sillón 1') returning id as gus \gset
select display_token as tv from public.branches where id = :'branch' \gset

-- Lectura pública por dirección
select tests.as_anon();
select is(public.get_public_branch('P-Barberia') ->> 'org_name', 'P Barberia', 'El local se encuentra por su dirección (sin importar mayúsculas)');
select is(jsonb_array_length(public.get_public_branch('p-barberia') -> 'branches' -> 0 -> 'staff'), 1, 'Muestra los barberos');
select is(public.get_public_branch('no-existe'), null, 'Dirección inexistente: nada');
select throws_ok(
  format($$ select public.public_create_visit('p-barberia', %L, 'Intruso', null, null, 'ip', 'dev') $$, :'branch'),
  '42501', null, 'El navegador no puede crear números directo (solo el servidor)');
select is_empty($$ select * from public.visits $$, 'Anónimo no ve ningún turno en la tabla');

-- Crear número (como el servidor)
set local role service_role;
select public.public_create_visit('p-barberia', :'branch', 'julio benítez', '0981 111-222', null, 'ip-1', 'dev-1') as v1 \gset
select is((:'v1'::jsonb ->> 'ticket_no')::int, 1, 'Primer número del día');
select (:'v1'::jsonb ->> 'public_token') as tok1 \gset
select is((select source::text from public.visits where public_token = :'tok1'), 'qr', 'Queda marcado como sacado por QR');
select throws_ok(
  format($$ select public.public_create_visit('p-barberia', %L, 'Julio otra vez', '0981111222', null, 'ip-1', 'dev-1') $$, :'branch'),
  'P0001', 'Ya tenés un número activo con ese celular', 'Un número activo por celular');
select public.public_create_visit('p-barberia', :'branch', 'Ana', null, :'gus', 'ip-1', 'dev-2') as v2 \gset
select (:'v2'::jsonb ->> 'public_token') as tok2 \gset
select throws_ok(
  format($$ select public.public_create_visit('p-barberia', %L, 'X', null, gen_random_uuid(), 'ip-1', 'dev-3') $$, :'branch'),
  'P0001', 'Ese barbero no atiende en este local', 'El barbero tiene que ser del local');

-- Límite por dispositivo (5 cada 10 min)
select public.public_create_visit('p-barberia', :'branch', 'D' || g, null, null, 'ip-2', 'dev-spam') from generate_series(1, 5) g;
select throws_ok(
  format($$ select public.public_create_visit('p-barberia', %L, 'D6', null, null, 'ip-2', 'dev-spam') $$, :'branch'),
  'P0001', 'Demasiados intentos. Esperá unos minutos o pedí tu número en el mostrador.', 'Frena el spam desde un mismo dispositivo');

-- Seguimiento
select tests.as_anon();
select is(public.get_visit_status(:'tok1') ->> 'name', 'Julio B.', 'Muestra nombre de pila + inicial');
select is(public.get_visit_status(:'tok1') ->> 'status', 'waiting', 'Estado en espera');
select ok(public.get_visit_status(:'tok1')::text !~ '0981|111222', 'El seguimiento nunca muestra el celular');
select is((public.get_visit_status(:'tok2') ->> 'ahead')::int, 1, 'Ana (pidió a Gustavo) tiene 1 adelante');
select is((public.get_visit_status(:'tok2') ->> 'requested_staff'), 'Gustavo', 'Y ve a quién pidió');
select is(public.get_visit_status('token-falso'), null, 'Token inválido: nada');

-- TV
select is(jsonb_array_length(public.get_display_state(:'tv') -> 'next'), 6, 'La TV muestra los próximos (máximo 6)');
select ok(public.get_display_state(:'tv')::text !~ '0981|111222', 'La TV nunca muestra celulares');
select is(public.get_display_state('tv-falsa'), null, 'Token de TV inválido: nada');

-- Cancelar por token
select is(public.cancel_visit_by_token(:'tok1') ->> 'status', 'cancelled', 'El cliente cancela su turno');
select throws_ok(format($$ select public.cancel_visit_by_token(%L) $$, :'tok1'), 'P0001', 'Tu turno ya no se puede cancelar', 'No cancela dos veces');

-- QR apagado y prueba vencida
select tests.as_superuser();
update public.branches set qr_checkin_enabled = false where id = :'branch';
set local role service_role;
select throws_ok(
  format($$ select public.public_create_visit('p-barberia', %L, 'X', null, null, 'ip-9', 'dev-9') $$, :'branch'),
  'P0001', 'Este local no está dando números por QR. Pedí tu número en el mostrador.', 'Con el QR apagado no se sacan números');
select tests.as_superuser();
update public.branches set qr_checkin_enabled = true where id = :'branch';
update public.subscriptions set trial_ends_at = now() - interval '4 days' where org_id = :'org'; -- pasada la gracia
set local role service_role;
select throws_ok(
  format($$ select public.public_create_visit('p-barberia', %L, 'X', null, null, 'ip-9', 'dev-9') $$, :'branch'),
  'P0001', 'Este local no está dando números por QR ahora.', 'Con la prueba vencida no se sacan números');
select tests.as_anon();
select is(public.get_public_branch('p-barberia') ->> 'open', 'false', 'La página pública avisa que está cerrado');

select * from finish();
rollback;
