-- Registro: celular con el negocio, doble envío sin duplicar, equipo inicial seguro y primeros pasos.
begin;
select plan(19);

select tests.create_user('ob-duenho@test.local') as u \gset
select tests.create_user('ob-otro@test.local') as otro \gset

select tests.authenticate_as(:'u');
select public.create_organization('Barbería Ña Ana', 'barberia-na-ana', 'Centro', '0981 555 444') as r1 \gset
select (:'r1'::jsonb ->> 'org_id') as org \gset
select (:'r1'::jsonb ->> 'branch_id') as branch \gset
select is((select contact_phone from public.organizations where id = :'org'), '595981555444', 'El celular se guarda con el negocio, listo para WhatsApp');
select is(public.create_organization(' barbería ña ana ', 'barberia-na-ana-2', 'Centro', null) ->> 'org_id', :'org',
  'Doble envío (mismo nombre, 10 minutos): devuelve el mismo negocio');
select is((select count(*)::int from public.organizations), 1, 'No crea un segundo negocio');
select throws_ok($$ select public.create_organization('Otro nombre', 'otro-nombre', 'Centro', '123') $$, 'P0001',
  'Revisá tu WhatsApp (ej. 0981 123 456)', 'Valida el celular');
select is((select count(*)::int from public.organizations), 1, '… y no deja nada a medias');
select lives_ok($$ select public.create_organization('Segundo local', 'segundo-local') $$, 'Un segundo negocio con otro nombre sí (es a propósito)');

-- Equipo inicial
select is(public.setup_starter_team(:'branch', array['Pedro', ' ', 'Lito'],
  '[{"name":"Corte","price_gs":50000,"duration_min":30},{"name":"Barba","price_gs":30000}]'::jsonb),
  '{"staff":2,"services":2}'::jsonb, 'Guarda barberos y servicios (ignora los vacíos)');
select is(public.setup_starter_team(:'branch', array['pedro', 'Lito'], '[{"name":"CORTE","price_gs":60000}]'::jsonb),
  '{"staff":0,"services":0}'::jsonb, 'Reintentar no duplica (sin importar mayúsculas)');
select results_eq(format($$ select display_name, chair_label from public.staff where branch_id = %L order by chair_label $$, :'branch'),
  $$ values ('Pedro', 'Sillón 1'), ('Lito', 'Sillón 2') $$, 'Cada barbero con su sillón');
select is((select price_gs from public.services where org_id = :'org' and name = 'Corte'), 50000::bigint, 'El precio no se pisa al reintentar');
select throws_ok(format($$ select public.setup_starter_team(%L, array['Uno', 'Dos'], '[]') $$, :'branch'), 'P0001',
  'Tu plan permite hasta 3 barbero(s)', 'Respeta el límite del plan');
select is((select count(*)::int from public.staff where branch_id = :'branch'), 2, '… y si se pasa no guarda ninguno');
select throws_ok(format($$ select public.setup_starter_team(%L, array[]::text[], '[{"name":"X","price_gs":1}]') $$, :'branch'), 'P0001',
  'Revisá los servicios: nombre y precio', 'Valida los servicios');

-- Primeros pasos
select is(public.get_setup_progress(:'org'), '{"staff":true,"visit":false,"cash":false,"sale":false,"qr":false}'::jsonb,
  'Primeros pasos: barberos cargados');
select public.open_cash(:'branch', 0);
select public.create_visit(:'branch', 'Primer cliente');
select is(public.get_setup_progress(:'org') ->> 'visit', 'true', 'Marca el primer turno');
select is(public.get_setup_progress(:'org') ->> 'cash', 'true', '… y la caja');

-- Permisos
select tests.authenticate_as(:'otro');
select throws_ok(format($$ select public.get_setup_progress(%L) $$, :'org'), '42501', null, 'Otro usuario no ve el avance');
select throws_ok(format($$ select public.setup_starter_team(%L, array['Intruso'], '[]') $$, :'branch'), '42501', null, 'Ni arma el equipo ajeno');
select tests.as_anon();
select throws_ok($$ select public.create_organization('X', 'xxx-anon') $$, '42501', null, 'Anónimo no crea negocios');

select * from finish();
rollback;
