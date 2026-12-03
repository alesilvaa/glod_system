-- Backoffice · inicio: uso, primeros pasos, contactos, registrados sin negocio y números reales.
begin;
select plan(28);

select tests.create_user('bh-owner@test.local') as owner \gset
select tests.create_user('bh-admin@test.local') as admin \gset
select tests.create_user('bh-sinnegocio@test.local') as lead \gset
select tests.create_user('bh-invitado@test.local') as invitado \gset
select tests.create_user('bh-viejo@test.local') as viejo \gset
insert into public.platform_admins (user_id) values (:'admin');
update auth.users set created_at = now() where id in (:'owner', :'admin', :'lead', :'invitado');
update auth.users set created_at = now() - interval '40 days' where id = :'viejo';

-- Punto de partida: los números incluyen lo que ya haya en la base
select tests.authenticate_as(:'admin');
select public.bo_metrics() as m0 \gset
select tests.as_superuser();

select tests.create_org('bh-uso', :'owner') as uso \gset
select tests.create_org('bh-paga', :'owner') as paga \gset
select tests.create_org('bh-cortesia', :'owner', 'active', 'pro') as cortesia \gset
select tests.create_org('bh-perdida', :'owner') as perdida \gset
select tests.create_org('bh-vencida', :'owner') as vencida \gset
update public.subscriptions set current_period_end = now() + interval '20 days' where org_id = :'cortesia';
update public.subscriptions set trial_ends_at = now() - interval '5 days' where org_id = :'vencida';
select tests.branch_of(:'uso') as branch \gset
insert into public.invitations (org_id, email, role, invited_by) values (:'uso', 'bh-invitado@test.local', 'reception', :'owner');
select price_gs as p_starter from public.plans where code = 'starter' \gset
select price_gs as p_pro from public.plans where code = 'pro' \gset

-- Permisos
select tests.authenticate_as(:'owner');
select throws_ok($$ select public.bo_list_leads() $$, '42501', null, 'Un dueño no ve a los registrados');
select throws_ok(format($$ select public.bo_mark_contacted(%L) $$, :'uso'), '42501', null, 'Ni marca contactos');
select throws_ok($$ select public.bo_metrics() $$, '42501', null, 'Ni ve los números de Glød');
select throws_ok(format($$ select private.org_usage(%L) $$, :'uso'), '42501', null, 'El uso no se llama directo');
select throws_ok(format($$ select private.org_monthly_gs(%L) $$, :'uso'), '42501', null, 'Lo que paga tampoco');

-- Uso y primeros pasos
select tests.authenticate_as(:'admin');
select is(public.bo_org_detail(:'uso') -> 'usage' -> 'steps', '{"staff":false,"visit":false,"cash":false,"sale":false,"qr":false}'::jsonb, 'Recién creado: ningún paso');
select is(public.bo_org_detail(:'uso') -> 'usage' ->> 'last_activity_at', null, 'Y sin actividad');
select tests.as_superuser();
insert into public.staff (org_id, branch_id, display_name) values (:'uso', :'branch', 'Ana');
select tests.authenticate_as(:'owner');
select (public.create_visit(:'branch', 'Uno') ->> 'id') as v1 \gset
select (public.create_visit(:'branch', 'Dos') ->> 'id') as v2 \gset
select (public.create_visit(:'branch', 'Tres') ->> 'id') as v3 \gset
select public.open_cash(:'branch', 0);
select tests.as_superuser();
update public.visits set created_at = now() - interval '10 days' where id in (:'v2', :'v3');
update public.visits set source = 'qr' where id = :'v3';
select tests.authenticate_as(:'admin');
select public.bo_org_detail(:'uso') -> 'usage' as u \gset
select is(:'u'::jsonb -> 'steps', '{"staff":true,"visit":true,"cash":true,"sale":false,"qr":true}'::jsonb, 'Marca cada paso hecho');
select is((:'u'::jsonb ->> 'visits_7d')::int, 1, 'Turnos de los últimos 7 días');
select is((:'u'::jsonb ->> 'visits_prev_7d')::int, 2, 'Turnos de los 7 días anteriores');
select is((select x -> 'usage' from jsonb_array_elements(public.bo_list_orgs()) x where x ->> 'id' = :'uso'), :'u'::jsonb, 'La lista y la ficha muestran lo mismo');
select ok(public.bo_list_orgs()::text !~ 'customer_name|customer_phone|"total_gs"', 'Sin datos de los clientes del local');

-- Contactos
select public.bo_set_next_contact(:'uso', (now() at time zone 'America/Asuncion')::date + 5, 'Más adelante');
select public.bo_mark_contacted(:'uso');
select ok((public.bo_org_detail(:'uso') ->> 'last_contacted_at') is not null, 'Guarda cuándo lo contactaste');
select is(public.bo_org_detail(:'uso') ->> 'next_contact_note', 'Más adelante', 'Un contacto futuro se mantiene');
select public.bo_set_next_contact(:'uso', (now() at time zone 'America/Asuncion')::date, 'Hoy');
select public.bo_mark_contacted(:'uso');
select is(public.bo_org_detail(:'uso') ->> 'next_contact_on', null, 'El de hoy queda hecho');
select public.bo_set_next_contact(:'uso', (now() at time zone 'America/Asuncion')::date + 5, 'Más adelante');
select public.bo_mark_contacted(:'uso', true);
select is(public.bo_org_detail(:'uso') ->> 'next_contact_on', null, 'Desde la ficha también se quita el futuro');

-- Registrados sin negocio
select ok(public.bo_list_leads() @> jsonb_build_array(jsonb_build_object('email', 'bh-sinnegocio@test.local')), 'Aparece quien no creó su negocio');
select ok(public.bo_list_leads()::text !~ 'bh-owner|bh-admin|bh-viejo', 'No aparecen dueños, equipo de Glød ni registros viejos');
select ok(public.bo_list_leads()::text !~* 'bh-invitado', 'Ni los invitados por un negocio');

-- Números: con descuento, sin cortesías y sin anulados
select public.bo_register_payment(:'paga', 'pro', 12, 1800000);
select public.bo_register_payment(:'perdida', 'starter', 1, 99000);
select (public.bo_register_payment(:'vencida', 'starter', 1, 99000) ->> 'id') as anulado \gset
select public.bo_void_payment(:'anulado', 'Por error', true);
select tests.as_superuser();
update public.subscriptions set current_period_end = now() - interval '6 days' where org_id = :'perdida';
select tests.authenticate_as(:'admin');
create function pg_temp.dif(_a jsonb, _b jsonb, _k text) returns bigint language sql as $$ select (_a ->> _k)::bigint - (_b ->> _k)::bigint $$;
select public.bo_metrics() as m1 \gset
select is(pg_temp.dif(:'m1', :'m0', 'mrr_gs'), 150000::bigint, 'MRR: 1.800.000 en 12 meses = 150.000 (la cortesía y lo vencido no suman)');
select is(pg_temp.dif(:'m1', :'m0', 'paying'), 1::bigint, 'Un cliente activo que paga');
select is(pg_temp.dif(:'m1', :'m0', 'collected_month_gs'), 1899000::bigint, 'Cobrado del mes, sin el anulado');
select is(pg_temp.dif(:'m1', :'m0', 'trials_finished'), 3::bigint, 'Terminaron la prueba: dos pagaron y una venció');
select is(pg_temp.dif(:'m1', :'m0', 'trials_paid'), 2::bigint, 'Dos pagaron (el anulado no cuenta)');
select is(pg_temp.dif(:'m1', :'m0', 'lost_30d'), 1::bigint, 'Una pagó y no renovó (la prueba vencida no cuenta)');
select is(jsonb_array_length(:'m1'::jsonb -> 'collected_by_month'), 6, 'Cobrado de los últimos 6 meses');
select is((:'m1'::jsonb -> 'collected_by_month' -> 5 ->> 'amount_gs')::bigint, (:'m1'::jsonb ->> 'collected_month_gs')::bigint, 'El último es el mes actual');
select public.bo_change_plan(:'paga', 'starter', 'Baja de plan');
select is(pg_temp.dif(public.bo_metrics(), :'m0', 'mrr_gs'), round(150000::numeric * :p_starter / :p_pro)::bigint, 'Cambio sin pago: se ajusta y conserva su descuento');

select * from finish();
rollback;
