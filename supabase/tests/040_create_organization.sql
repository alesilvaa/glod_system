-- RPC create_organization: transaccional, deja al usuario como dueño con 10 días de prueba.
begin;
select plan(10);

select tests.create_user('nuevo-duenho@test.local') as u \gset

select tests.as_anon();
select throws_ok($$ select public.create_organization('X', 'xxx') $$, '42501', null, 'Anónimo no crea negocios');

select tests.authenticate_as(:'u');
select lives_ok($$ select public.create_organization('Barbería Nueva', 'barberia-nueva', 'Centro') $$, 'Crea el negocio');

select results_eq($$ select name, slug from public.organizations $$,
  $$ values ('Barbería Nueva', 'barberia-nueva') $$, 'Ve su negocio nuevo');
select results_eq($$ select role::text from public.memberships $$, array['owner'], 'Queda como dueño');
select results_eq($$ select name from public.branches $$, array['Centro'], 'Con su primera sucursal');
select ok(
  (select status = 'trialing'
          and trial_ends_at = ((now() at time zone 'America/Asuncion')::date + 10)::timestamp at time zone 'America/Asuncion'
   from public.subscriptions),
  'Prueba de 10 días: vence a las 00:00 (Asunción) del día 11');
select is((select count(*)::int from public.org_settings), 1, 'Con sus ajustes');

select throws_ok($$ select public.create_organization('Otra', 'barberia-nueva') $$, '23505', null, 'La dirección no se repite');
select throws_ok($$ select public.create_organization('Otra', 'Con Espacios') $$, '23514', null, 'La dirección valida formato');

select tests.as_superuser();
select is(
  (select count(*)::int from public.audit_log a join public.organizations o on o.id = a.org_id where o.slug = 'barberia-nueva'),
  1, 'Queda registrado en auditoría');

select * from finish();
rollback;
