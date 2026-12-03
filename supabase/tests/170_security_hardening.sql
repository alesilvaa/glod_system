-- Seguridad: equipo solo por RPC, columnas editables y límite del QR por local.
begin;
select plan(17);

select tests.create_user('sec-owner@test.local') as owner \gset
select tests.create_user('sec-victima@test.local') as victima \gset
select tests.create_user('sec-cajero@test.local') as cajero \gset
select tests.create_org('sec-inicial', :'owner', 'active', 'starter') as org \gset
select tests.branch_of(:'org') as branch \gset
select tests.add_member(:'org', :'cajero', 'reception');
update public.subscriptions set current_period_end = now() + interval '20 days' where org_id = :'org';
select id as m_cajero from public.memberships where org_id = :'org' and user_id = :'cajero' \gset

-- 1. Equipo: nada directo en la tabla
select tests.authenticate_as(:'owner');
select throws_ok(format($$ insert into public.memberships (org_id, user_id, role) values (%L, %L, 'manager') $$, :'org', :'victima'),
  '42501', null, 'No agrega a nadie sin invitación (ni con un rol fuera de su plan)');
select throws_ok(format($$ update public.memberships set role = 'manager' where id = %L $$, :'m_cajero'),
  '42501', null, 'No sube a encargado en el plan Inicial por la tabla');
select throws_ok(format($$ delete from public.memberships where id = %L $$, :'m_cajero'),
  '42501', null, 'No borra miembros por la tabla');
select throws_ok(format($$ select public.change_member_role(%L, 'manager') $$, :'m_cajero'), 'P0001',
  'El rol encargado está disponible en el plan Pro', 'Por la RPC sigue valiendo el plan');
select lives_ok(format($$ select public.remove_member(%L) $$, :'m_cajero'), 'Quitar a alguien sigue andando por la RPC');
select lives_ok(format($$ select public.create_invitation(%L, 'nuevo@test.local', 'reception') $$, :'org'), 'Invitar sigue andando');

-- 2. Datos del negocio y sucursales
select throws_ok(format($$ update public.organizations set slug = 'otra-direccion' where id = %L $$, :'org'), '42501', null,
  'La dirección pública no se cambia (está en los carteles QR)');
select throws_ok(format($$ update public.organizations set timezone = 'Mars/Base' where id = %L $$, :'org'), '42501', null, 'Ni la zona horaria');
select throws_ok(format($$ update public.organizations set created_at = '2020-01-01' where id = %L $$, :'org'), '42501', null, 'Ni la fecha de alta');
select lives_ok(format($$ update public.organizations set name = 'Nuevo nombre', contact_phone = '595981000222' where id = %L $$, :'org'),
  'Nombre y celular sí (Configuración)');
select throws_ok(format($$ update public.branches set display_token = 'facil' where id = %L $$, :'branch'), '42501', null,
  'El enlace de la TV solo se renueva con su RPC (siempre aleatorio)');
select lives_ok(format($$ update public.branches set name = 'Centro', address = 'Palma 123', qr_checkin_enabled = false where id = %L $$, :'branch'),
  'Nombre, dirección y QR de la sucursal sí');
select throws_ok(format($$ insert into public.branches (org_id, name, display_token) values (%L, 'Otra', 'facil') $$, :'org'), '42501', null,
  'Una sucursal nueva no elige su enlace de TV');
update public.branches set qr_checkin_enabled = true where id = :'branch';

-- 3. QR: la misma IP en otro local no comparte el límite
select tests.as_superuser();
select tests.create_org('sec-otro-local', :'victima') as org2 \gset
select tests.branch_of(:'org2') as branch2 \gset
set local role service_role;
select public.public_create_visit('sec-inicial', :'branch', 'C' || g, null, null, 'ip-tigo', 'dev-' || g) from generate_series(1, 20) g;
select throws_ok(format($$ select public.public_create_visit('sec-inicial', %L, 'C21', null, null, 'ip-tigo', 'dev-21') $$, :'branch'),
  'P0001', 'Demasiados intentos. Esperá unos minutos o pedí tu número en el mostrador.', '20 números por IP cada 10 minutos en un local');
select lives_ok(format($$ select public.public_create_visit('sec-otro-local', %L, 'Ana', null, null, 'ip-tigo', 'dev-x') $$, :'branch2'),
  'Esa IP igual saca número en otro local');
select public.public_create_visit('sec-otro-local', :'branch2', 'D' || g, null, null, 'ip-tigo', 'dev-d' || g) from generate_series(1, 19) g;
select lives_ok(format($$ select public.public_create_visit('sec-otro-local', %L, 'D20', null, null, 'ip-otra', 'dev-d1') $$, :'branch2'),
  'El dispositivo cuenta aparte');
select tests.as_superuser();
select tests.create_org('sec-tercero', :'victima') as org3 \gset
select tests.branch_of(:'org3') as branch3 \gset
insert into private.rate_limits (key) select 'ip:ip-tigo' from generate_series(1, 20);
set local role service_role;
select throws_ok(format($$ select public.public_create_visit('sec-tercero', %L, 'Bot', null, null, 'ip-tigo', 'dev-bot') $$, :'branch3'),
  'P0001', null, 'Un bot que recorre locales desde una IP se frena (60 en total)');

select * from finish();
rollback;
