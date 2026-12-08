-- Tablas y velocidad (plan 07/12/2026, entregas 8 y 10).
-- · list_sales: suma el origen del turno (fila, QR o "sin espera") para la tabla de Ventas.
-- · get_app_context: lo que toda pantalla interna necesita (accesos, funciones del plan, ajustes y
--   barbero vinculado) en una sola consulta, en vez de dos rondas por navegación.

create or replace function public.list_sales(_branch uuid, _date date default null, _session uuid default null) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  _org uuid;
  _tz text;
begin
  select b.org_id, o.timezone into _org, _tz
  from public.branches b join public.organizations o on o.id = b.org_id where b.id = _branch;
  if _org is null or not private.can_see_money(_org, _branch) then
    raise exception 'No tenés permiso para ver las ventas' using errcode = '42501';
  end if;
  if num_nonnulls(_date, _session) <> 1 then
    raise exception 'Elegí un día o una caja' using errcode = 'P0001';
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', s.id, 'created_at', s.created_at, 'total_gs', s.total_gs, 'status', s.status,
      'ticket_no', v.ticket_no, 'customer_name', v.customer_name, 'source', v.source::text,
      'charged_by', private.user_name(s.created_by),
      'cash_label', c.label, 'cash_open', c.status = 'open',
      'voided_at', s.voided_at, 'voided_by', private.user_name(s.voided_by), 'void_reason', s.void_reason,
      'items', (select jsonb_agg(jsonb_build_object(
          'id', i.id, 'type', i.item_type, 'name', i.name_snapshot, 'qty', i.qty, 'unit_price_gs', i.unit_price_gs,
          'total_gs', i.total_gs, 'staff_id', i.staff_id, 'staff', st.display_name) order by i.item_type, i.name_snapshot, i.id)
        from public.sale_items i left join public.staff st on st.id = i.staff_id where i.sale_id = s.id),
      'payments', (select jsonb_agg(jsonb_build_object(
          'id', p.id, 'method', p.method, 'amount_gs', p.amount_gs, 'tendered_gs', p.tendered_gs) order by p.method, p.id)
        from public.payments p where p.sale_id = s.id)
    ) order by s.created_at desc, s.id)
    from public.sales s
    join public.cash_sessions c on c.id = s.cash_session_id
    left join public.visits v on v.id = s.visit_id
    where s.branch_id = _branch
      and (_session is null or s.cash_session_id = _session)
      and (_date is null or (s.created_at >= _date::timestamp at time zone _tz
                             and s.created_at < (_date + 1)::timestamp at time zone _tz))
  ), '[]'::jsonb);
end;
$$;

create function public.get_app_context(_org uuid, _branch uuid) returns jsonb
language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object(
    'access', coalesce((
      select jsonb_agg(jsonb_build_object(
        'org_id', m.org_id, 'role', m.role, 'org_name', o.name, 'org_slug', o.slug,
        'branches', coalesce((
          select jsonb_agg(jsonb_build_object(
            'id', b.id, 'name', b.name, 'address', b.address,
            'active_staff', (select count(*) from public.staff st where st.branch_id = b.id and st.active)
          ) order by b.created_at)
          from public.branches b where b.org_id = m.org_id and b.active
        ), '[]'::jsonb)
      ))
      from public.memberships m join public.organizations o on o.id = m.org_id
      where m.user_id = (select auth.uid())
    ), '[]'::jsonb),
    'entitlements', case when exists (select 1 from public.memberships m where m.org_id = _org and m.user_id = (select auth.uid()))
                         then public.get_entitlements(_org) end,
    'settings', (select jsonb_build_object('commission_mode', s.commission_mode, 'barber_can_charge', s.barber_can_charge)
                 from public.org_settings s where s.org_id = _org),
    'staff_id', (select st.id from public.staff st
                 where st.user_id = (select auth.uid()) and st.branch_id = _branch and st.active limit 1)
  );
$$;
revoke all on function public.get_app_context(uuid, uuid) from public, anon;
grant execute on function public.get_app_context(uuid, uuid) to authenticated;
