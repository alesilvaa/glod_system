-- Rebanada 5 · Metas y reportes.
-- Los reportes cuentan solo ventas vigentes (status = 'completed') y agrupan por día en la zona
-- horaria del negocio. Los ve dueño/encargado; el barbero ve solo lo suyo con my_day().

create type public.goal_metric as enum ('revenue', 'services');
create type public.goal_period as enum ('day', 'week', 'month');

create table public.goals (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id) on delete cascade,
  -- null = todo el negocio
  branch_id uuid,
  -- null = meta de la sucursal / negocio; con valor = meta de ese barbero
  staff_id uuid,
  metric public.goal_metric not null,
  period public.goal_period not null,
  target bigint not null check (target > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique nulls not distinct (org_id, branch_id, staff_id, metric, period),
  foreign key (branch_id, org_id) references public.branches (id, org_id),
  foreign key (staff_id, org_id) references public.staff (id, org_id)
);
create index goals_org_idx on public.goals (org_id);
create trigger goals_touch before update on public.goals
  for each row execute function private.touch_updated_at();

alter table public.goals enable row level security;

-- Lectura: dueño/encargado/recepción todo; el barbero, las generales y las suyas.
create policy goals_select on public.goals for select to authenticated using (
  public.is_member(org_id) and (
    public.has_role(org_id, array['owner', 'manager', 'reception']::public.member_role[])
    or staff_id is null
    or staff_id in (select id from public.staff where user_id = (select auth.uid()))
  )
);
create policy goals_insert on public.goals for insert to authenticated
  with check (public.has_role(org_id, array['owner', 'manager']::public.member_role[]) and public.org_can_write(org_id));
create policy goals_update on public.goals for update to authenticated
  using (public.has_role(org_id, array['owner', 'manager']::public.member_role[]) and public.org_can_write(org_id))
  with check (public.has_role(org_id, array['owner', 'manager']::public.member_role[]));
-- Una meta no es un registro contable: se puede borrar.
create policy goals_delete on public.goals for delete to authenticated
  using (public.has_role(org_id, array['owner', 'manager']::public.member_role[]) and public.org_can_write(org_id));

-- ---------------------------------------------------------------------------
-- Períodos (en la zona del negocio). Semana: lunes a domingo.
-- ---------------------------------------------------------------------------
create function public.period_bounds(_org uuid, _period public.goal_period, _ref date default null)
returns jsonb language sql stable security definer set search_path = '' as $$
  with base as (
    select coalesce(_ref, (now() at time zone o.timezone)::date) as d from public.organizations o where o.id = _org
  ), b as (
    select case _period
             when 'day' then d
             when 'week' then (date_trunc('week', d))::date
             else (date_trunc('month', d))::date end as f,
           case _period
             when 'day' then d
             when 'week' then (date_trunc('week', d) + interval '6 days')::date
             else (date_trunc('month', d) + interval '1 month - 1 day')::date end as t
    from base
  )
  select jsonb_build_object(
    'from', f, 'to', t,
    'prev_from', case _period when 'month' then (f - interval '1 month')::date else f - (t - f + 1) end,
    'prev_to', f - 1
  ) from b;
$$;

-- Ventas vigentes del período con su día local (base de todos los reportes).
create function private.sales_in(_org uuid, _branch uuid, _from date, _to date)
returns table (id uuid, branch_id uuid, total_gs bigint, local_day date)
language sql stable security definer set search_path = '' as $$
  select s.id, s.branch_id, s.total_gs, (s.created_at at time zone o.timezone)::date
  from public.sales s join public.organizations o on o.id = s.org_id
  where s.org_id = _org and s.status = 'completed'
    and (_branch is null or s.branch_id = _branch)
    and (s.created_at at time zone o.timezone)::date between _from and _to
    -- Solo sucursales a las que el usuario tiene acceso.
    and public.can_access_branch(s.branch_id);
$$;
revoke all on function private.sales_in(uuid, uuid, date, date) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Reporte del panel (5.1 / 5.5). _branch null = todas las sucursales accesibles.
-- ---------------------------------------------------------------------------
create function public.report_summary(_org uuid, _branch uuid, _period public.goal_period, _ref date default null)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  _b jsonb := public.period_bounds(_org, _period, _ref);
  _from date := (_b ->> 'from')::date;
  _to date := (_b ->> 'to')::date;
  _chart_from date;
begin
  if not public.has_role(_org, array['owner', 'manager']::public.member_role[]) then
    raise exception 'Solo el dueño o el encargado ven los reportes' using errcode = '42501';
  end if;
  if _branch is not null and not public.can_access_branch(_branch) then
    raise exception 'No tenés acceso a esa sucursal' using errcode = '42501';
  end if;
  -- El gráfico de "hoy" muestra los últimos 7 días; semana y mes, sus propios días.
  _chart_from := case when _period = 'day' then _to - 6 else _from end;

  return jsonb_build_object(
    'from', _from, 'to', _to, 'period', _period,
    'revenue_gs', (select coalesce(sum(total_gs), 0) from private.sales_in(_org, _branch, _from, _to)),
    'prev_revenue_gs', (select coalesce(sum(total_gs), 0)
                        from private.sales_in(_org, _branch, (_b ->> 'prev_from')::date, (_b ->> 'prev_to')::date)),
    'sales_count', (select count(*) from private.sales_in(_org, _branch, _from, _to)),
    'services_count', (select coalesce(sum(i.qty), 0) from public.sale_items i
                       join private.sales_in(_org, _branch, _from, _to) s on s.id = i.sale_id where i.item_type = 'service'),
    'services_gs', (select coalesce(sum(i.total_gs), 0) from public.sale_items i
                    join private.sales_in(_org, _branch, _from, _to) s on s.id = i.sale_id where i.item_type = 'service'),
    'products_count', (select coalesce(sum(i.qty), 0) from public.sale_items i
                       join private.sales_in(_org, _branch, _from, _to) s on s.id = i.sale_id where i.item_type = 'product'),
    'products_gs', (select coalesce(sum(i.total_gs), 0) from public.sale_items i
                    join private.sales_in(_org, _branch, _from, _to) s on s.id = i.sale_id where i.item_type = 'product'),
    'avg_wait_min', (
      select round(avg(extract(epoch from (v.called_at - v.created_at)) / 60))
      from public.visits v
      where v.org_id = _org and (_branch is null or v.branch_id = _branch) and public.can_access_branch(v.branch_id)
        and v.called_at is not null and v.service_date between _from and _to
    ),
    'waiting_now', (
      select count(*) from public.visits v
      where v.org_id = _org and (_branch is null or v.branch_id = _branch) and public.can_access_branch(v.branch_id)
        and v.status = 'waiting' and v.service_date = public.branch_service_date(v.branch_id)
    ),
    'daily', (
      select jsonb_agg(jsonb_build_object('day', d::date, 'revenue_gs', coalesce(t.total, 0)) order by d)
      from generate_series(_chart_from, _to, interval '1 day') d
      left join (select local_day, sum(total_gs) as total from private.sales_in(_org, _branch, _chart_from, _to) group by local_day) t
        on t.local_day = d::date
    ),
    'branch_goal_gs', (
      select target from public.goals g
      where g.org_id = _org and g.staff_id is null and g.metric = 'revenue' and g.period = _period
        and g.branch_id is not distinct from _branch
    ),
    'by_staff', coalesce((
      select jsonb_agg(x order by (x ->> 'revenue_gs')::bigint desc, x ->> 'name')
      from (
        select jsonb_build_object(
          'staff_id', st.id, 'name', st.display_name, 'photo_url', st.photo_url,
          'services_count', coalesce((select sum(i.qty) from public.sale_items i
            join private.sales_in(_org, _branch, _from, _to) s on s.id = i.sale_id
            where i.staff_id = st.id and i.item_type = 'service'), 0),
          'revenue_gs', coalesce((select sum(i.total_gs) from public.sale_items i
            join private.sales_in(_org, _branch, _from, _to) s on s.id = i.sale_id where i.staff_id = st.id), 0),
          'goal_gs', (select target from public.goals g
            where g.staff_id = st.id and g.metric = 'revenue' and g.period = _period)
        ) as x
        from public.staff st
        where st.org_id = _org and st.active and (_branch is null or st.branch_id = _branch)
          and public.can_access_branch(st.branch_id)
      ) q
    ), '[]'::jsonb)
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- "Mi día" del barbero: solo lo suyo (o lo ve recepción y arriba).
-- ---------------------------------------------------------------------------
create function public.my_day(_staff uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  _st public.staff;
  _day date;
begin
  select * into _st from public.staff where id = _staff;
  if not found or not (private.is_self_staff(_staff)
     or (public.can_access_branch(_st.branch_id)
         and public.has_role(_st.org_id, array['owner', 'manager', 'reception']::public.member_role[]))) then
    raise exception 'No tenés acceso a ese barbero' using errcode = '42501';
  end if;
  _day := public.branch_service_date(_st.branch_id);

  return jsonb_build_object(
    'day', _day,
    'services_count', coalesce((select sum(i.qty) from public.sale_items i
      join public.sales s on s.id = i.sale_id join public.organizations o on o.id = s.org_id
      where i.staff_id = _staff and i.item_type = 'service' and s.status = 'completed'
        and (s.created_at at time zone o.timezone)::date = _day), 0),
    'revenue_gs', coalesce((select sum(i.total_gs) from public.sale_items i
      join public.sales s on s.id = i.sale_id join public.organizations o on o.id = s.org_id
      where i.staff_id = _staff and s.status = 'completed'
        and (s.created_at at time zone o.timezone)::date = _day), 0),
    'goal_gs', (select target from public.goals where staff_id = _staff and metric = 'revenue' and period = 'day'),
    'goal_services', (select target from public.goals where staff_id = _staff and metric = 'services' and period = 'day'),
    'items', coalesce((
      select jsonb_agg(jsonb_build_object('name', i.name_snapshot, 'qty', i.qty, 'total_gs', i.total_gs,
                                          'at', s.created_at, 'type', i.item_type) order by s.created_at desc)
      from public.sale_items i join public.sales s on s.id = i.sale_id join public.organizations o on o.id = s.org_id
      where i.staff_id = _staff and s.status = 'completed' and (s.created_at at time zone o.timezone)::date = _day
    ), '[]'::jsonb)
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- Exportar ventas del período (CSV en la app). Dueño/encargado.
-- ---------------------------------------------------------------------------
create function public.export_sales(_org uuid, _branch uuid, _period public.goal_period, _ref date default null)
returns table (
  fecha date, hora text, sucursal text, turno int, estado text, items text, barberos text,
  efectivo bigint, transferencia bigint, qr bigint, tarjeta bigint, total bigint
)
language plpgsql stable security definer set search_path = '' as $$
declare
  _b jsonb := public.period_bounds(_org, _period, _ref);
begin
  if not public.has_role(_org, array['owner', 'manager']::public.member_role[]) then
    raise exception 'Solo el dueño o el encargado exportan ventas' using errcode = '42501';
  end if;
  return query
  select (s.created_at at time zone o.timezone)::date,
         to_char(s.created_at at time zone o.timezone, 'HH24:MI'),
         b.name, v.ticket_no,
         case s.status when 'completed' then 'Cobrada' else 'Anulada' end,
         (select string_agg(case when i.qty > 1 then i.qty || 'x ' else '' end || i.name_snapshot, ', ') from public.sale_items i where i.sale_id = s.id),
         (select string_agg(distinct st.display_name, ', ') from public.sale_items i join public.staff st on st.id = i.staff_id where i.sale_id = s.id),
         coalesce((select sum(p.amount_gs) from public.payments p where p.sale_id = s.id and p.method = 'cash'), 0)::bigint,
         coalesce((select sum(p.amount_gs) from public.payments p where p.sale_id = s.id and p.method = 'transfer'), 0)::bigint,
         coalesce((select sum(p.amount_gs) from public.payments p where p.sale_id = s.id and p.method = 'qr'), 0)::bigint,
         coalesce((select sum(p.amount_gs) from public.payments p where p.sale_id = s.id and p.method = 'card'), 0)::bigint,
         s.total_gs
  from public.sales s
  join public.organizations o on o.id = s.org_id
  join public.branches b on b.id = s.branch_id
  left join public.visits v on v.id = s.visit_id
  where s.org_id = _org and (_branch is null or s.branch_id = _branch) and public.can_access_branch(s.branch_id)
    and (s.created_at at time zone o.timezone)::date between (_b ->> 'from')::date and (_b ->> 'to')::date
  order by s.created_at;
end;
$$;

do $$
declare f text;
begin
  foreach f in array array[
    'period_bounds(uuid, public.goal_period, date)', 'report_summary(uuid, uuid, public.goal_period, date)',
    'my_day(uuid)', 'export_sales(uuid, uuid, public.goal_period, date)'
  ] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
