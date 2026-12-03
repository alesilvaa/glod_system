-- Backoffice · inicio: uso de cada cliente, primeros pasos, contactos hechos y números reales.
-- Solo cantidades y fechas: nunca la facturación de los locales ni datos de sus clientes.

alter table public.platform_accounts add column last_contacted_at timestamptz;

create index visits_org_created_idx on public.visits (org_id, created_at desc);
create index visits_org_qr_idx on public.visits (org_id) where source = 'qr';
create index sales_org_created_idx on public.sales (org_id, created_at desc);
create index cash_sessions_org_idx on public.cash_sessions (org_id);

-- Uso de un negocio. Las dos semanas son de 7 días corridos: comparan los mismos días de la
-- semana (un domingo cerrado no parece una caída).
create function private.org_usage(_org uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'last_activity_at', greatest((select max(created_at) from public.visits where org_id = _org),
                                 (select max(created_at) from public.sales where org_id = _org)),
    'visits_7d', (select count(*) from public.visits where org_id = _org and created_at > now() - interval '7 days'),
    'visits_prev_7d', (select count(*) from public.visits where org_id = _org
                       and created_at > now() - interval '14 days' and created_at <= now() - interval '7 days'),
    'visits_30d', (select count(*) from public.visits where org_id = _org and created_at > now() - interval '30 days'),
    'sales_30d', (select count(*) from public.sales where org_id = _org and status = 'completed' and created_at > now() - interval '30 days'),
    'steps', jsonb_build_object(
      'staff', exists (select 1 from public.staff where org_id = _org),
      'visit', exists (select 1 from public.visits where org_id = _org),
      'cash', exists (select 1 from public.cash_sessions where org_id = _org),
      'sale', exists (select 1 from public.sales where org_id = _org and status = 'completed'),
      'qr', exists (select 1 from public.visits where org_id = _org and source = 'qr')));
$$;

-- Lo que paga por mes un cliente activo: su último pago válido repartido en sus meses (con su
-- descuento). Si cambió de plan sin pagar, se ajusta por la relación de precios. Sin pagos: 0.
create function private.org_monthly_gs(_org uuid) returns bigint
language sql stable security definer set search_path = '' as $$
  select coalesce((
    select round(p.amount_gs::numeric / p.months
      * case when p.plan_code <> s.plan_code and old.price_gs > 0 then cur.price_gs::numeric / old.price_gs else 1 end)
    from public.platform_payments p
    join public.subscriptions s on s.org_id = p.org_id
    join public.plans old on old.code = p.plan_code
    join public.plans cur on cur.code = s.plan_code
    where p.org_id = _org and p.voided_at is null
    order by p.paid_at desc, p.period_end desc limit 1
  ), 0)::bigint;
$$;

-- Registrar que ya hablaste con el negocio. Quita el contacto agendado si era para hoy o antes
-- (o siempre, con _clear); uno agendado para más adelante se mantiene.
create function public.bo_mark_contacted(_org uuid, _clear boolean default false) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.lock_subscription(_org);
  insert into public.platform_accounts (org_id, last_contacted_at) values (_org, now())
  on conflict (org_id) do update set last_contacted_at = now(), updated_at = now();
  update public.platform_accounts set next_contact_on = null, next_contact_note = null
  where org_id = _org and (_clear or next_contact_on <= (now() at time zone 'America/Asuncion')::date);
  perform private.audit(_org, 'bo.contacted', 'platform_accounts', _org);
end;
$$;

-- Personas que se registraron en los últimos 30 días y no crearon su negocio.
-- No cuenta al equipo de Glød ni a quienes fueron invitados por un negocio.
create function public.bo_list_leads() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.assert_platform_admin();
  return coalesce((
    select jsonb_agg(jsonb_build_object('id', x.id, 'email', x.email, 'name', x.name,
      'created_at', x.created_at, 'confirmed', x.confirmed) order by x.created_at desc)
    from (
      select u.id, u.email, u.raw_user_meta_data ->> 'full_name' as name, u.created_at,
             u.email_confirmed_at is not null as confirmed
      from auth.users u
      where u.created_at > now() - interval '30 days' and u.invited_at is null and u.deleted_at is null
        and not exists (select 1 from public.memberships m where m.user_id = u.id)
        and not exists (select 1 from public.platform_admins a where a.user_id = u.id)
        and not exists (select 1 from public.invitations i where lower(i.email) = lower(u.email))
      order by u.created_at desc limit 50
    ) x
  ), '[]'::jsonb);
end;
$$;

-- Números de Glød. "Terminaron la prueba": ya pagaron alguna vez o se les venció.
-- "No renovaron": pagaron alguna vez y en los últimos 30 días terminó su gracia sin renovar.
create or replace function public.bo_metrics() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  _month date := date_trunc('month', now() at time zone 'America/Asuncion')::date;
begin
  perform private.assert_platform_admin();
  return (
    with o as materialized (
      select s.org_id, public.subscription_phase(s.org_id) as phase, public.subscription_ends_at(s.org_id) as ends_at,
             s.trial_ends_at, s.suspended_at, private.org_monthly_gs(s.org_id) as monthly,
             exists (select 1 from public.platform_payments p
                     where p.org_id = s.org_id and p.voided_at is null and p.amount_gs > 0) as paid
      from public.subscriptions s
    )
    select jsonb_build_object(
      'mrr_gs', coalesce(sum(monthly) filter (where phase = 'active'), 0),
      'paying', count(*) filter (where phase = 'active' and monthly > 0),
      'trials', count(*) filter (where phase = 'trial'),
      'active', count(*) filter (where phase = 'active'),
      'grace', count(*) filter (where phase = 'grace'),
      'read_only', count(*) filter (where phase = 'read_only'),
      'ending_7d', count(*) filter (where phase in ('trial', 'active') and ends_at < now() + interval '7 days'),
      'trials_finished', count(*) filter (where paid or trial_ends_at <= now()),
      'trials_paid', count(*) filter (where paid),
      'lost_30d', count(*) filter (where paid and suspended_at is null and phase in ('read_only', 'canceled')
        and ends_at + interval '3 days' > now() - interval '30 days'),
      'collected_month_gs', (select coalesce(sum(amount_gs), 0) from public.platform_payments
        where voided_at is null and paid_at >= _month::timestamp at time zone 'America/Asuncion'),
      'collected_by_month', (
        select jsonb_agg(jsonb_build_object('month', to_char(m, 'YYYY-MM'), 'amount_gs', coalesce((
          select sum(p.amount_gs) from public.platform_payments p
          where p.voided_at is null
            and p.paid_at >= m::timestamp at time zone 'America/Asuncion'
            and p.paid_at < (m + interval '1 month')::timestamp at time zone 'America/Asuncion'), 0)) order by m)
        from generate_series(_month - interval '5 months', _month, interval '1 month') as m)
    ) from o
  );
end;
$$;

create or replace function public.bo_list_orgs() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.assert_platform_admin();
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', o.id, 'name', o.name, 'slug', o.slug, 'created_at', o.created_at, 'contact_phone', o.contact_phone,
      'status', public.subscription_status(o.id), 'phase', public.subscription_phase(o.id),
      'ends_at', private.effective_end(o.id), 'suspended_at', s.suspended_at,
      'last_contacted_at', a.last_contacted_at, 'usage', private.org_usage(o.id),
      'next_contact_on', a.next_contact_on, 'next_contact_note', a.next_contact_note, 'plan_code', s.plan_code,
      'requested_plan_code', s.requested_plan_code, 'requested_at', s.requested_at,
      'trial_ends_at', s.trial_ends_at, 'current_period_end', s.current_period_end,
      'branches', (select count(*) from public.branches b where b.org_id = o.id and b.active),
      'staff', (select count(*) from public.staff st where st.org_id = o.id and st.active),
      'max_branches', public.org_limit(o.id, 'max_branches'),
      'max_staff', public.org_limit(o.id, 'max_staff'),
      'owner_email', (select u.email from public.memberships m join auth.users u on u.id = m.user_id
                      where m.org_id = o.id and m.role = 'owner' order by m.created_at limit 1),
      'owner_name', (select u.raw_user_meta_data ->> 'full_name' from public.memberships m join auth.users u on u.id = m.user_id
                     where m.org_id = o.id and m.role = 'owner' order by m.created_at limit 1),
      'sales_30d', (select count(*) from public.sales x where x.org_id = o.id and x.status = 'completed'
                    and x.created_at > now() - interval '30 days'),
      'last_payment', (select jsonb_build_object('paid_at', p.paid_at, 'amount_gs', p.amount_gs, 'plan_code', p.plan_code, 'months', p.months)
                       from public.platform_payments p where p.org_id = o.id and p.voided_at is null order by p.paid_at desc limit 1),
      'paid_total_gs', (select coalesce(sum(amount_gs), 0) from public.platform_payments p where p.org_id = o.id and p.voided_at is null)
    ) order by s.requested_at desc nulls last, public.subscription_ends_at(o.id) nulls last)
    from public.organizations o join public.subscriptions s on s.org_id = o.id
    left join public.platform_accounts a on a.org_id = o.id
  ), '[]'::jsonb);
end;
$$;

create or replace function public.bo_org_detail(_org uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.assert_platform_admin();
  return (
    select jsonb_build_object(
      'id', o.id, 'name', o.name, 'slug', o.slug, 'contact_phone', o.contact_phone, 'created_at', o.created_at,
      'phase', public.subscription_phase(o.id), 'plan_code', s.plan_code, 'ends_at', private.effective_end(o.id),
      'suspended_at', s.suspended_at, 'suspend_reason', a.suspend_reason,
      'requested_plan_code', s.requested_plan_code, 'requested_at', s.requested_at,
      'next_contact_on', a.next_contact_on, 'next_contact_note', a.next_contact_note,
      'last_contacted_at', a.last_contacted_at, 'usage', private.org_usage(o.id),
      'limits', (select jsonb_agg(jsonb_build_object('key', k.key, 'used', k.used, 'value', public.org_limit(o.id, k.key),
          'plan_value', (select value from public.plan_limits l where l.key = k.key and l.plan_code = coalesce(s.plan_code, 'starter')),
          'override', (select value from public.org_limit_overrides ov where ov.org_id = o.id and ov.key = k.key)))
        from (values ('max_branches', (select count(*) from public.branches b where b.org_id = o.id and b.active)),
                     ('max_staff', (select count(*) from public.staff st where st.org_id = o.id and st.active))) as k (key, used)),
      'modules', (select jsonb_agg(jsonb_build_object('code', m.module_code,
          'in_plan', exists (select 1 from public.plan_modules pm where pm.module_code = m.module_code and pm.plan_code = coalesce(s.plan_code, 'pro')),
          'manual', exists (select 1 from public.org_modules om where om.org_id = o.id and om.module_code = m.module_code and om.source = 'manual' and om.enabled)
        ) order by m.module_code)
        from (select distinct module_code from public.plan_modules) m),
      'branches', (select coalesce(jsonb_agg(jsonb_build_object('id', b.id, 'name', b.name, 'active', b.active,
          'qr', b.qr_checkin_enabled, 'staff', (select count(*) from public.staff st where st.branch_id = b.id and st.active))
          order by b.created_at), '[]'::jsonb) from public.branches b where b.org_id = o.id),
      'members', (select coalesce(jsonb_agg(jsonb_build_object('id', m.id, 'role', m.role, 'email', u.email,
          'name', u.raw_user_meta_data ->> 'full_name', 'last_sign_in_at', u.last_sign_in_at)
          order by array_position(array['owner', 'manager', 'reception', 'barber']::public.member_role[], m.role), u.email), '[]'::jsonb)
        from public.memberships m join auth.users u on u.id = m.user_id where m.org_id = o.id),
      'payments', (select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'paid_at', p.paid_at, 'plan_code', p.plan_code,
          'months', p.months, 'amount_gs', p.amount_gs, 'method', p.method, 'reference', p.reference, 'note', p.note,
          'period_start', p.period_start, 'period_end', p.period_end, 'voided_at', p.voided_at, 'void_reason', p.void_reason,
          'restores', private.payment_is_last_change(p.id)) order by p.paid_at desc, p.period_end desc), '[]'::jsonb)
        from public.platform_payments p where p.org_id = o.id),
      'notes', (select coalesce(jsonb_agg(jsonb_build_object('id', n.id, 'body', n.body, 'created_at', n.created_at,
          'by', private.user_name(n.created_by)) order by n.created_at desc), '[]'::jsonb)
        from public.platform_notes n where n.org_id = o.id and n.hidden_at is null),
      'history', (select coalesce(jsonb_agg(jsonb_build_object('id', h.id, 'action', h.action, 'diff', h.diff,
          'created_at', h.created_at, 'by', private.user_name(h.actor_id)) order by h.id desc), '[]'::jsonb)
        from (select * from public.audit_log l where l.org_id = o.id
              and (l.action like 'bo.%' or l.action in ('organization.created', 'plan.requested'))
              order by l.id desc limit 50) h)
    )
    from public.organizations o
    join public.subscriptions s on s.org_id = o.id
    left join public.platform_accounts a on a.org_id = o.id
    where o.id = _org
  );
end;
$$;

do $$
declare f text;
begin
  foreach f in array array['bo_mark_contacted(uuid, boolean)', 'bo_list_leads()'] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
revoke all on function private.org_usage(uuid), private.org_monthly_gs(uuid) from public, anon, authenticated;
