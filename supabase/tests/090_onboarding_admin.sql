-- Invitaciones, miembros, ciclo de la suscripción y backoffice.
begin;
select plan(36);

select tests.create_user('o-owner@test.local') as owner \gset
select tests.create_user('o-manager@test.local') as manager \gset
select tests.create_user('nuevo.barbero@test.local') as invitee \gset
select tests.create_user('o-intruso@test.local') as intruso \gset
select tests.create_user('o-admin@test.local') as admin \gset
select tests.create_org('o-negocio', :'owner') as org \gset
select tests.branch_of(:'org') as branch \gset
select tests.add_member(:'org', :'manager', 'manager');
insert into public.staff (org_id, branch_id, display_name) values (:'org', :'branch', 'Sin usuario') returning id as staff \gset
insert into public.platform_admins (user_id) values (:'admin');

-- Invitaciones
select tests.authenticate_as(:'manager');
select throws_ok(format($$ select public.create_invitation(%L, 'x@test.local', 'barber') $$, :'org'), '42501', null, 'Solo el dueño invita');
select tests.authenticate_as(:'owner');
select throws_ok(format($$ select public.create_invitation(%L, 'no-es-correo', 'barber') $$, :'org'), 'P0001', 'El correo no es válido', 'Valida el correo');
select throws_ok(format($$ select public.create_invitation(%L, 'x@test.local', 'owner') $$, :'org'), 'P0001', 'No se puede invitar como dueño', 'No se invita como dueño');
select throws_ok(format($$ select public.create_invitation(%L, 'o-manager@test.local', 'barber') $$, :'org'), 'P0001', 'Esa persona ya es parte del equipo', 'No invita a quien ya está');
select (public.create_invitation(:'org', ' Nuevo.Barbero@test.local ', 'barber', array[:'branch']::uuid[], :'staff') ->> 'token') as tok1 \gset
select (public.create_invitation(:'org', 'nuevo.barbero@test.local', 'barber', array[:'branch']::uuid[], :'staff') ->> 'token') as tok \gset
select is((select count(*)::int from public.invitations where org_id = :'org' and revoked_at is null), 1, 'Reenviar reemplaza la invitación anterior');
select is((select email from public.invitations where token = :'tok'), 'nuevo.barbero@test.local', 'Guarda el correo normalizado');

-- Aceptar
select tests.authenticate_as(:'intruso');
select is(public.get_invitation(:'tok') ->> 'email_matches', 'false', 'Otro usuario ve que no es para él');
select throws_ok(format($$ select public.accept_invitation(%L) $$, :'tok'), '42501', 'Esta invitación es para otro correo', 'No la puede usar otro');
select tests.authenticate_as(:'invitee');
select is(public.get_invitation(:'tok1') ->> 'status', 'revoked', 'La anterior quedó anulada');
select is(public.get_invitation(:'tok') ->> 'status', 'pending', 'La vigente está pendiente');
select is((public.accept_invitation(:'tok') ->> 'role'), 'barber', 'Acepta y entra como barbero');
select is((select role::text from public.memberships where org_id = :'org' and user_id = :'invitee'), 'barber', 'Queda como miembro');
select is((select user_id from public.staff where id = :'staff'), :'invitee'::uuid, 'Y vinculado a su barbero');
select throws_ok(format($$ select public.accept_invitation(%L) $$, :'tok'), 'P0001', 'La invitación ya fue usada', 'No se usa dos veces');

select tests.authenticate_as(:'owner');
select (public.create_invitation(:'org', 'tarde@test.local', 'reception') ->> 'token') as tok_late \gset
select tests.as_superuser();
update public.invitations set expires_at = now() - interval '1 minute' where token = :'tok_late';
select tests.create_user('tarde@test.local') as tarde \gset
select tests.authenticate_as(:'tarde');
select throws_ok(format($$ select public.accept_invitation(%L) $$, :'tok_late'), 'P0001',
  'La invitación venció. Pedile al dueño que te mande otra', 'Una invitación vencida no sirve');

-- Miembros
select tests.authenticate_as(:'manager');
select throws_ok($$ select public.list_members(gen_random_uuid()) $$, '42501', null, 'No lista equipos ajenos');
select is(jsonb_array_length(public.list_members(:'org')), 3, 'El encargado ve el equipo (dueño, encargado, barbero)');
select (select id from public.memberships where org_id = :'org' and user_id = :'invitee') as m_invitee \gset
select throws_ok(format($$ select public.change_member_role(%L, 'reception') $$, :'m_invitee'), '42501', null, 'El encargado no cambia roles');
select tests.authenticate_as(:'owner');
select lives_ok(format($$ select public.change_member_role(%L, 'reception', array[%L]::uuid[]) $$, :'m_invitee', :'branch'), 'El dueño cambia roles');
select (select id from public.memberships where org_id = :'org' and user_id = :'owner') as m_owner \gset
select throws_ok(format($$ select public.remove_member(%L) $$, :'m_owner'), 'P0001', 'No podés quitarte a vos mismo', 'El dueño no se quita a sí mismo');
select lives_ok(format($$ select public.remove_member(%L) $$, :'m_invitee'), 'El dueño quita a alguien');
select is((select user_id from public.staff where id = :'staff'), null, 'Su barbero queda sin usuario');
select throws_ok(format($$ update public.staff set user_id = %L where id = %L $$, :'intruso', :'staff'), 'P0001',
  'Ese usuario no es parte del negocio', 'No se vincula un barbero a alguien de afuera');

-- Dirección del negocio
select tests.as_anon();
select is(public.slug_available('o-negocio'), false, 'Dirección ocupada');
select is(public.slug_available('backoffice'), false, 'Dirección reservada');
select is(public.slug_available('barberia-nueva'), true, 'Dirección libre');

-- Tarea diaria de suscripciones
select tests.as_superuser();
select tests.create_user('t1@test.local') as t1 \gset
select tests.create_org('vence-hoy', :'t1') as org_vence \gset
select tests.create_org('vence-pronto', :'t1') as org_pronto \gset
select tests.create_org('gracia-terminada', :'t1') as org_gracia \gset
update public.subscriptions set trial_ends_at = now() - interval '1 hour' where org_id = :'org_vence';
update public.subscriptions set trial_ends_at = now() + interval '1 day' where org_id = :'org_pronto';
update public.subscriptions set status = 'expired', trial_ends_at = now() - interval '11 days' where org_id = :'org_gracia';
select private.subscription_tick();
select is((select status::text from public.subscriptions where org_id = :'org_vence'), 'expired', 'Prueba terminada → vencida');
select is((select status::text from public.subscriptions where org_id = :'org_gracia'), 'canceled', '10 días después de vencer → cancelada');
select is((select count(*)::int from public.domain_events where org_id = :'org_pronto' and name = 'trial.ending'), 1, 'Avisa antes de que termine la prueba');

-- Backoffice
select tests.authenticate_as(:'owner');
select throws_ok($$ select public.bo_list_orgs() $$, '42501', 'Solo el equipo de Glød', 'Un dueño no entra al backoffice');
select lives_ok(format($$ select public.request_plan(%L, 'starter') $$, :'org'), 'El dueño pide el plan Inicial');
select tests.authenticate_as(:'admin');
select ok(jsonb_array_length(public.bo_list_orgs()) >= 1, 'El admin lista negocios');
select lives_ok(format($$ select public.bo_activate_plan(%L, 'starter', 1) $$, :'org'), 'El admin activa el plan tras la transferencia');
select is(public.subscription_status(:'org'::uuid)::text, 'active', 'Queda activo');
select lives_ok(format($$ select public.bo_set_extra_branches(%L, 2) $$, :'org'), 'Suma 2 sucursales extra');
select is(public.org_limit(:'org', 'max_branches'), 3, 'Límite = 1 del plan + 2 extra');

select * from finish();
rollback;
