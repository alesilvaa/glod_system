-- Planes por funciones, prueba hasta el fin del día 10, 3 días de gracia y pagos registrados.
-- Decisiones 28/11/2026 (docs/architecture.md §13):
--   · Prueba: 10 días calendario, vence a las 00:00 (hora del negocio) del día 11.
--   · Al vencer (prueba o período pago): 3 días de gracia operando; después solo lectura;
--     10 días después del vencimiento, cancelada (datos conservados).
--   · Planes: Inicial = fila, QR/TV, cobro, caja y reporte del día. Pro suma stock, comisiones,
--     metas, reportes de semana/mes, exportar, cobro del barbero y rol encargado. Multi suma el
--     consolidado de sucursales. Prueba = límites del Inicial con funciones del Pro.
--   · Qué función va en qué plan es DATO (plan_modules): cambiarlo no requiere código.

-- ---------------------------------------------------------------------------
-- Contacto del dueño (WhatsApp desde el backoffice)
-- ---------------------------------------------------------------------------
alter table public.organizations add column contact_phone text check (contact_phone ~ '^[0-9]{6,15}$');

-- ---------------------------------------------------------------------------
-- Módulos por plan
-- ---------------------------------------------------------------------------
update public.modules set is_core = false where code in ('inventory', 'commissions', 'goals');
insert into public.modules (code, name, is_core) values
  ('reports_advanced', 'Reportes de semana y mes', false),
  ('export', 'Exportar a Excel', false),
  ('barber_charge', 'Cobro desde el celular del barbero', false),
  ('manager_role', 'Rol encargado', false),
  ('multi_branch', 'Consolidado de sucursales', false);

insert into public.plan_modules (plan_code, module_code)
select p, m
from unnest(array['pro', 'multi']) as p,
     unnest(array['inventory', 'commissions', 'goals', 'reports_advanced', 'export', 'barber_charge', 'manager_role']) as m;
insert into public.plan_modules (plan_code, module_code) values ('multi', 'multi_branch');

-- ---------------------------------------------------------------------------
-- Fechas en la zona del negocio
-- ---------------------------------------------------------------------------
-- Medianoche (inicio) del día que cae _days días después de la fecha local de _ts.
create function private.local_midnight_after(_org uuid, _ts timestamptz, _days int) returns timestamptz
language sql stable security definer set search_path = '' as $$
  select (((_ts at time zone o.timezone)::date + _days)::timestamp at time zone o.timezone)
  from public.organizations o where o.id = _org;
$$;

-- ---------------------------------------------------------------------------
-- Fase de la suscripción: trial | active | grace | read_only | canceled
-- ---------------------------------------------------------------------------
create function public.subscription_ends_at(_org uuid) returns timestamptz
language sql stable security definer set search_path = '' as $$
  select case when s.plan_code is null then s.trial_ends_at else s.current_period_end end
  from public.subscriptions s where s.org_id = _org;
$$;

create function public.subscription_phase(_org uuid) returns text
language sql stable security definer set search_path = '' as $$
  select case
    when s.status = 'canceled' then 'canceled'
    when e.ends_at is null then case when s.status = 'active' then 'active' else 'read_only' end
    when now() < e.ends_at then case when s.plan_code is null then 'trial' else 'active' end
    when now() < e.ends_at + interval '3 days' then 'grace'
    else 'read_only'
  end
  from public.subscriptions s, lateral (select public.subscription_ends_at(s.org_id) as ends_at) e
  where s.org_id = _org;
$$;

-- El enum de estado se mantiene, derivado de la fase.
create or replace function public.subscription_status(_org uuid) returns public.subscription_status
language sql stable security definer set search_path = '' as $$
  select case public.subscription_phase(_org)
    when 'trial' then 'trialing'
    when 'active' then 'active'
    when 'canceled' then 'canceled'
    else 'expired'
  end::public.subscription_status;
$$;

-- Escribe en prueba, activo y gracia.
create or replace function public.org_can_write(_org uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(public.subscription_phase(_org) in ('trial', 'active', 'grace'), false);
$$;

-- Core: siempre (salvo cancelado). Resto: según el plan (en prueba, el Pro) o agregados activados.
create or replace function public.has_module(_org uuid, _code text) returns boolean
language sql stable security definer set search_path = '' as $$
  select case
    when x.ph is null or x.ph = 'canceled' then false
    when (select is_core from public.modules where code = _code) then true
    when exists (
      select 1 from public.plan_modules
      where module_code = _code
        and plan_code = coalesce((select plan_code from public.subscriptions where org_id = _org), 'pro')
    ) then true
    else exists (select 1 from public.org_modules where org_id = _org and module_code = _code and enabled)
  end
  from (select public.subscription_phase(_org) as ph) x;
$$;

-- Límites: override > plan elegido > en prueba, los del Inicial.
create or replace function public.org_limit(_org uuid, _key text) returns int
language plpgsql stable security definer set search_path = '' as $$
declare
  _value int;
  _plan text;
begin
  select o.value into _value from public.org_limit_overrides o where o.org_id = _org and o.key = _key;
  if found then
    return _value;
  end if;
  select coalesce(s.plan_code, 'starter') into _plan from public.subscriptions s where s.org_id = _org;
  select l.value into _value from public.plan_limits l where l.plan_code = _plan and l.key = _key;
  if found then
    return _value;
  end if;
  return 0;
end;
$$;

create or replace function public.get_entitlements(_org uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_member(_org) then
    raise exception 'No sos miembro de este negocio' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'status', public.subscription_status(_org),
    'phase', public.subscription_phase(_org),
    'plan_code', (select plan_code from public.subscriptions where org_id = _org),
    'requested_plan_code', (select requested_plan_code from public.subscriptions where org_id = _org),
    'trial_ends_at', (select trial_ends_at from public.subscriptions where org_id = _org),
    'ends_at', public.subscription_ends_at(_org),
    'grace_until', public.subscription_ends_at(_org) + interval '3 days',
    'modules', (
      select coalesce(jsonb_agg(m.code order by m.code), '[]'::jsonb)
      from public.modules m where public.has_module(_org, m.code)
    ),
    'limits', (
      select jsonb_object_agg(k, public.org_limit(_org, k))
      from unnest(array['max_branches', 'max_staff', 'max_active_tickets_per_branch']) as k
    )
  );
end;
$$;


-- complete_sale: stock, comisiones y cobro del barbero según el plan.
create or replace function public.complete_sale(
  _branch uuid,
  _client_request_id uuid,
  _items jsonb,
  _payments jsonb,
  _visit uuid default null
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  _org uuid;
  _existing public.sales;
  _session uuid;
  _v public.visits;
  _mode public.commission_mode;
  _sale uuid;
  _item jsonb;
  _pay jsonb;
  _qty int;
  _staff uuid;
  _name text;
  _price bigint;
  _cost bigint;
  _pct numeric(5, 2);
  _track boolean;
  _stock int;
  _total bigint := 0;
  _paid bigint := 0;
  _change bigint := 0;
  _is_barber_charge boolean := false;
begin
  select org_id into _org from public.branches where id = _branch;
  if _org is null or not public.can_access_branch(_branch) then
    raise exception 'No tenés acceso a esta sucursal' using errcode = '42501';
  end if;

  -- Idempotencia: el mismo pedido (doble toque, reintento) devuelve la venta ya hecha.
  select * into _existing from public.sales where org_id = _org and client_request_id = _client_request_id;
  if found then
    return jsonb_build_object('sale_id', _existing.id, 'total_gs', _existing.total_gs, 'change_gs', 0, 'repeated', true);
  end if;

  if _visit is not null then
    select * into _v from public.visits where id = _visit and branch_id = _branch for update;
    if not found then
      raise exception 'Ese turno no es de esta sucursal' using errcode = 'P0001';
    end if;
    if _v.status <> 'pending_payment' then
      raise exception 'Ese turno no está pendiente de cobro' using errcode = 'P0001';
    end if;
    _is_barber_charge := private.is_self_staff(_v.served_by_staff_id)
      and (select barber_can_charge from public.org_settings where org_id = _org)
      and public.has_module(_org, 'barber_charge');
  end if;

  if not (public.has_role(_org, array['owner', 'manager', 'reception']::public.member_role[]) or _is_barber_charge) then
    raise exception 'No tenés permiso para cobrar' using errcode = '42501';
  end if;
  if not public.org_can_write(_org) then
    raise exception 'Tu cuenta está en solo lectura' using errcode = '42501';
  end if;

  select id into _session from public.cash_sessions where branch_id = _branch and status = 'open';
  if _session is null then
    raise exception 'Abrí la caja para poder cobrar' using errcode = 'P0001', hint = 'cash_closed';
  end if;

  if jsonb_typeof(_items) <> 'array' or jsonb_array_length(_items) = 0 then
    raise exception 'Agregá al menos un servicio o producto' using errcode = 'P0001';
  end if;
  if jsonb_typeof(_payments) <> 'array' or jsonb_array_length(_payments) = 0 then
    raise exception 'Elegí cómo paga' using errcode = 'P0001';
  end if;

  select commission_mode into _mode from public.org_settings where org_id = _org;

  insert into public.sales (org_id, branch_id, visit_id, cash_session_id, client_request_id, total_gs)
  values (_org, _branch, _visit, _session, _client_request_id, 1) -- total real abajo
  returning id into _sale;

  for _item in select * from jsonb_array_elements(_items) loop
    _qty := coalesce((_item ->> 'qty')::int, 1);
    _staff := coalesce((_item ->> 'staff_id')::uuid, _v.served_by_staff_id);
    if _staff is not null and not exists (select 1 from public.staff where id = _staff and org_id = _org) then
      raise exception 'Ese barbero no es de este negocio' using errcode = 'P0001';
    end if;

    if _item ->> 'type' = 'service' then
      select name, price_gs, 0, commission_pct into _name, _price, _cost, _pct
      from public.services where id = (_item ->> 'id')::uuid and org_id = _org and active;
      if not found then
        raise exception 'Hay un servicio que no está disponible' using errcode = 'P0001';
      end if;
    elsif _item ->> 'type' = 'product' then
      select name, price_gs, cost_gs, commission_pct, track_stock into _name, _price, _cost, _pct, _track
      from public.products where id = (_item ->> 'id')::uuid and org_id = _org and active;
      if not found then
        raise exception 'Hay un producto que no está disponible' using errcode = 'P0001';
      end if;
      if _track and public.has_module(_org, 'inventory') then
        insert into public.stock_levels (org_id, branch_id, product_id, qty)
        values (_org, _branch, (_item ->> 'id')::uuid, 0) on conflict (branch_id, product_id) do nothing;
        select qty into _stock from public.stock_levels
        where branch_id = _branch and product_id = (_item ->> 'id')::uuid for update;
        if _stock < _qty then
          raise exception 'Stock insuficiente de % (quedan %)', _name, _stock using errcode = 'P0001', hint = 'stock';
        end if;
        update public.stock_levels set qty = qty - _qty, updated_at = now()
        where branch_id = _branch and product_id = (_item ->> 'id')::uuid;
        insert into public.stock_movements (org_id, branch_id, product_id, qty_delta, reason, ref_id)
        values (_org, _branch, (_item ->> 'id')::uuid, -_qty, 'sale', _sale);
      end if;
    else
      raise exception 'Tipo de ítem inválido' using errcode = 'P0001';
    end if;

    -- Comisión: solo si el negocio la usa. % del ítem o, si no tiene, el del barbero.
    if _mode = 'none' or _staff is null or not public.has_module(_org, 'commissions') then
      _pct := 0;
    else
      _pct := coalesce(_pct, (select default_commission_pct from public.staff where id = _staff), 0);
    end if;

    insert into public.sale_items (org_id, sale_id, item_type, service_id, product_id, staff_id, name_snapshot,
                                   qty, unit_price_gs, unit_cost_gs, commission_pct, commission_gs, total_gs)
    values (_org, _sale, (_item ->> 'type')::public.sale_item_type,
            case when _item ->> 'type' = 'service' then (_item ->> 'id')::uuid end,
            case when _item ->> 'type' = 'product' then (_item ->> 'id')::uuid end,
            _staff, _name, _qty, _price, _cost, _pct, round(_price * _qty * _pct / 100), _price * _qty);
    _total := _total + _price * _qty;
  end loop;

  if _total <= 0 then
    raise exception 'El total tiene que ser mayor a cero' using errcode = 'P0001';
  end if;

  for _pay in select * from jsonb_array_elements(_payments) loop
    if (_pay ->> 'amount')::bigint is null or (_pay ->> 'amount')::bigint <= 0 then
      raise exception 'Cada pago tiene que ser mayor a cero' using errcode = 'P0001';
    end if;
    if _pay ->> 'tendered' is not null and (_pay ->> 'tendered')::bigint < (_pay ->> 'amount')::bigint then
      raise exception 'El efectivo recibido no alcanza' using errcode = 'P0001';
    end if;
    insert into public.payments (org_id, sale_id, method, amount_gs, tendered_gs)
    values (_org, _sale, (_pay ->> 'method')::public.payment_method, (_pay ->> 'amount')::bigint,
            case when _pay ->> 'method' = 'cash' then (_pay ->> 'tendered')::bigint end);
    _paid := _paid + (_pay ->> 'amount')::bigint;
    _change := _change + coalesce((_pay ->> 'tendered')::bigint - (_pay ->> 'amount')::bigint, 0);
  end loop;

  if _paid <> _total then
    raise exception 'Los pagos (%) no coinciden con el total (%)', private.fmt_gs(_paid), private.fmt_gs(_total)
      using errcode = 'P0001';
  end if;

  update public.sales set total_gs = _total where id = _sale;
  if _visit is not null then
    update public.visits set status = 'done' where id = _visit;
  end if;

  perform private.audit(_org, 'sale.completed', 'sales', _sale, jsonb_build_object('total_gs', _total));
  perform private.emit_event(_org, 'sale.completed', jsonb_build_object('sale_id', _sale, 'branch_id', _branch, 'total_gs', _total));
  return jsonb_build_object('sale_id', _sale, 'total_gs', _total, 'change_gs', _change, 'repeated', false);
end;
$$;

-- adjust_stock: el control de stock es del plan Pro.
create or replace function public.adjust_stock(_branch uuid, _product uuid, _kind text, _qty int, _note text default null)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  _org uuid;
  _current int;
  _delta int;
  _reason public.stock_reason;
begin
  select org_id into _org from public.branches where id = _branch;
  if _org is null or not public.can_access_branch(_branch)
     or not public.has_role(_org, array['owner', 'manager']::public.member_role[]) then
    raise exception 'No tenés permiso para cambiar el stock' using errcode = '42501';
  end if;
  if not public.org_can_write(_org) then
    raise exception 'Tu cuenta está en solo lectura' using errcode = '42501';
  end if;
  if not public.has_module(_org, 'inventory') then
    raise exception 'El control de stock está disponible en el plan Pro' using errcode = '42501', hint = 'module:inventory';
  end if;
  if not exists (select 1 from public.products where id = _product and org_id = _org and track_stock) then
    raise exception 'Ese producto no lleva control de stock' using errcode = 'P0001';
  end if;

  -- Fila de stock bloqueada (crea en 0 si no existía).
  insert into public.stock_levels (org_id, branch_id, product_id, qty)
  values (_org, _branch, _product, 0)
  on conflict (branch_id, product_id) do nothing;
  select qty into _current from public.stock_levels
  where branch_id = _branch and product_id = _product for update;

  if _kind = 'purchase' then
    if _qty is null or _qty <= 0 then
      raise exception 'La cantidad tiene que ser mayor a cero' using errcode = 'P0001';
    end if;
    _delta := _qty;
    _reason := 'purchase';
  elsif _kind = 'adjust' then
    if _qty is null or _qty < 0 then
      raise exception 'El stock no puede ser negativo' using errcode = 'P0001';
    end if;
    _delta := _qty - _current;
    _reason := 'adjust';
  else
    raise exception 'Tipo de ajuste inválido' using errcode = 'P0001';
  end if;

  if _delta <> 0 then
    update public.stock_levels set qty = qty + _delta, updated_at = now()
    where branch_id = _branch and product_id = _product;
    insert into public.stock_movements (org_id, branch_id, product_id, qty_delta, reason, note)
    values (_org, _branch, _product, _delta, _reason, nullif(trim(_note), ''));
    perform private.audit(_org, 'stock.' || _kind, 'products', _product,
      jsonb_build_object('branch_id', _branch, 'from', _current, 'to', _current + _delta));
  end if;

  return jsonb_build_object('product_id', _product, 'branch_id', _branch, 'qty', _current + _delta);
end;
$$;

-- report_summary: semana/mes (Pro) y consolidado de sucursales (Multi).
create or replace function public.report_summary(_org uuid, _branch uuid, _period public.goal_period, _ref date default null)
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
  if _period <> 'day' and not public.has_module(_org, 'reports_advanced') then
    raise exception 'Los reportes de semana y mes están disponibles en el plan Pro' using errcode = '42501', hint = 'module:reports_advanced';
  end if;
  if _branch is null and not public.has_module(_org, 'multi_branch') and (select count(*) from public.branches where org_id = _org and active) > 1 then
    raise exception 'El consolidado de sucursales está disponible en el plan Multi' using errcode = '42501', hint = 'module:multi_branch';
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

-- export_sales: exportar es del plan Pro.
create or replace function public.export_sales(_org uuid, _branch uuid, _period public.goal_period, _ref date default null)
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
  if not public.has_module(_org, 'export') then
    raise exception 'Exportar está disponible en el plan Pro' using errcode = '42501', hint = 'module:export';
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

-- my_day: "Mi día" con metas es del plan Pro.
create or replace function public.my_day(_staff uuid) returns jsonb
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
  if not public.has_module(_st.org_id, 'goals') then
    raise exception 'Mi día está disponible en el plan Pro' using errcode = '42501', hint = 'module:goals';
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

-- create_invitation: el rol encargado es del plan Pro.
create or replace function public.create_invitation(_org uuid, _email text, _role public.member_role,
                                         _branch_ids uuid[] default null, _staff uuid default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  _mail text := lower(trim(coalesce(_email, '')));
  _inv public.invitations;
begin
  if not public.has_role(_org, array['owner']::public.member_role[]) then
    raise exception 'Solo el dueño invita gente' using errcode = '42501';
  end if;
  if not public.org_can_write(_org) then
    raise exception 'Tu cuenta está en solo lectura' using errcode = '42501';
  end if;
  if _role = 'manager' and not public.has_module(_org, 'manager_role') then
    raise exception 'El rol encargado está disponible en el plan Pro' using errcode = 'P0001', hint = 'module:manager_role';
  end if;
  if _role = 'owner' then
    raise exception 'No se puede invitar como dueño' using errcode = 'P0001';
  end if;
  if _mail !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'El correo no es válido' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.memberships m join auth.users u on u.id = m.user_id
             where m.org_id = _org and lower(u.email) = _mail) then
    raise exception 'Esa persona ya es parte del equipo' using errcode = 'P0001';
  end if;
  if _branch_ids is not null and exists (
    select 1 from unnest(_branch_ids) b where not exists (select 1 from public.branches where id = b and org_id = _org)
  ) then
    raise exception 'Sucursal inválida' using errcode = 'P0001';
  end if;
  if _staff is not null and not exists (
    select 1 from public.staff where id = _staff and org_id = _org and user_id is null
  ) then
    raise exception 'Ese barbero ya tiene usuario o no existe' using errcode = 'P0001';
  end if;

  -- Reenviar: la invitación pendiente anterior se reemplaza.
  update public.invitations set revoked_at = now()
  where org_id = _org and email = _mail and accepted_at is null and revoked_at is null;

  insert into public.invitations (org_id, email, role, branch_ids, staff_id)
  values (_org, _mail, _role, _branch_ids, _staff) returning * into _inv;
  perform private.audit(_org, 'invitation.created', 'invitations', _inv.id, jsonb_build_object('role', _role));
  return jsonb_build_object('id', _inv.id, 'token', _inv.token, 'email', _inv.email,
    'user_exists', exists (select 1 from auth.users where lower(email) = _mail));
end;
$$;

-- change_member_role: el rol encargado es del plan Pro.
create or replace function public.change_member_role(_membership uuid, _role public.member_role, _branch_ids uuid[] default null)
returns void language plpgsql security definer set search_path = '' as $$
declare
  _m public.memberships;
begin
  select * into _m from public.memberships where id = _membership for update;
  if not found or not public.has_role(_m.org_id, array['owner']::public.member_role[]) then
    raise exception 'Solo el dueño cambia roles' using errcode = '42501';
  end if;
  if not public.org_can_write(_m.org_id) then
    raise exception 'Tu cuenta está en solo lectura' using errcode = '42501';
  end if;
  if _role = 'manager' and not public.has_module(_m.org_id, 'manager_role') then
    raise exception 'El rol encargado está disponible en el plan Pro' using errcode = 'P0001', hint = 'module:manager_role';
  end if;
  update public.memberships set role = _role, branch_ids = case when _role in ('owner', 'manager') then null else _branch_ids end
  where id = _membership;
  perform private.audit(_m.org_id, 'member.role_changed', 'memberships', _membership,
    jsonb_build_object('from', _m.role, 'to', _role));
end;
$$;

-- bo_set_extra_branches: en prueba la base es el plan Inicial.
create or replace function public.bo_set_extra_branches(_org uuid, _extra int) returns void
language plpgsql security definer set search_path = '' as $$
declare
  _base int;
begin
  perform private.assert_platform_admin();
  if _extra is null or _extra not between 0 and 20 then
    raise exception 'Entre 0 y 20 sucursales extra' using errcode = 'P0001';
  end if;
  select l.value into _base from public.plan_limits l
  where l.key = 'max_branches' and l.plan_code = (select coalesce(plan_code, 'starter') from public.subscriptions where org_id = _org);
  delete from public.org_limit_overrides where org_id = _org and key = 'max_branches';
  if _extra > 0 and _base is not null then
    insert into public.org_limit_overrides (org_id, key, value) values (_org, 'max_branches', _base + _extra);
  end if;
  perform private.audit(_org, 'bo.extra_branches', 'org_limit_overrides', _org, jsonb_build_object('extra', _extra));
end;
$$;

-- create_organization: la prueba vence al fin del día 10 (hora del negocio).
create or replace function public.create_organization(_name text, _slug text, _branch_name text default 'Casa Central')
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  _uid uuid := auth.uid();
  _org uuid;
  _branch uuid;
begin
  if _uid is null then
    raise exception 'Tenés que iniciar sesión' using errcode = '42501';
  end if;

  -- Freno de abuso: hasta 5 negocios propios por usuario.
  if (select count(*) from public.memberships where user_id = _uid and role = 'owner') >= 5 then
    raise exception 'Llegaste al máximo de negocios por cuenta' using errcode = 'P0001';
  end if;

  if exists (select 1 from public.organizations where slug = lower(trim(_slug))) then
    raise exception 'Esa dirección ya está en uso' using errcode = '23505', hint = 'slug_taken';
  end if;

  insert into public.organizations (name, slug)
  values (trim(_name), lower(trim(_slug)))
  returning id into _org;

  insert into public.subscriptions (org_id, status, trial_ends_at)
  values (_org, 'trialing', private.local_midnight_after(_org, now(), 10));

  insert into public.branches (org_id, name) values (_org, trim(_branch_name)) returning id into _branch;
  insert into public.memberships (org_id, user_id, role) values (_org, _uid, 'owner');
  insert into public.org_settings (org_id) values (_org);

  perform private.audit(_org, 'organization.created', 'organizations', _org);
  perform private.emit_event(_org, 'org.created', jsonb_build_object('org_id', _org, 'branch_id', _branch));

  return jsonb_build_object('org_id', _org, 'branch_id', _branch);
end;
$$;

-- ---------------------------------------------------------------------------
-- Metas: solo con el módulo (Pro)
-- ---------------------------------------------------------------------------
drop policy goals_insert on public.goals;
drop policy goals_update on public.goals;
create policy goals_insert on public.goals for insert to authenticated
  with check (public.has_role(org_id, array['owner', 'manager']::public.member_role[])
              and public.org_can_write(org_id) and public.has_module(org_id, 'goals'));
create policy goals_update on public.goals for update to authenticated
  using (public.has_role(org_id, array['owner', 'manager']::public.member_role[])
         and public.org_can_write(org_id) and public.has_module(org_id, 'goals'))
  with check (public.has_role(org_id, array['owner', 'manager']::public.member_role[]));

-- ---------------------------------------------------------------------------
-- Pagos de la suscripción (cobro manual: transferencia, efectivo…)
-- ---------------------------------------------------------------------------
create type public.platform_payment_method as enum ('transfer', 'cash', 'card', 'other');

create table public.platform_payments (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id) on delete cascade,
  plan_code text not null references public.plans (code),
  months int not null check (months between 1 and 24),
  amount_gs bigint not null check (amount_gs >= 0),
  method public.platform_payment_method not null default 'transfer',
  reference text check (length(reference) <= 120),
  note text check (length(note) <= 300),
  period_start timestamptz not null,
  period_end timestamptz not null,
  paid_at timestamptz not null default now(),
  recorded_by uuid default auth.uid(),
  check (period_end > period_start)
);
create index platform_payments_org_idx on public.platform_payments (org_id, paid_at desc);
alter table public.platform_payments enable row level security;
-- El dueño ve su historial de pagos; se escriben solo desde el backoffice.
create policy platform_payments_select on public.platform_payments for select to authenticated
  using (public.has_role(org_id, array['owner']::public.member_role[]));
revoke insert, update, delete on public.platform_payments from anon, authenticated;

-- Registrar un pago y extender el período (si renueva el mismo plan, se suma al final del vigente).
create function public.bo_register_payment(_org uuid, _plan text, _months int, _amount_gs bigint,
                                           _method public.platform_payment_method default 'transfer',
                                           _reference text default null, _note text default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  _s public.subscriptions;
  _start timestamptz;
  _end timestamptz;
  _tz text;
begin
  perform private.assert_platform_admin();
  if not exists (select 1 from public.plans where code = _plan and active) then
    raise exception 'Ese plan no existe' using errcode = 'P0001';
  end if;
  if _months is null or _months not between 1 and 24 then
    raise exception 'Entre 1 y 24 meses' using errcode = 'P0001';
  end if;
  if _amount_gs is null or _amount_gs < 0 then
    raise exception 'Monto inválido' using errcode = 'P0001';
  end if;
  select * into _s from public.subscriptions where org_id = _org for update;
  if not found then
    raise exception 'Ese negocio no existe' using errcode = 'P0002';
  end if;
  select timezone into _tz from public.organizations where id = _org;

  _start := case when _s.plan_code = _plan and _s.status = 'active' and _s.current_period_end > now()
                 then _s.current_period_end else now() end;
  _end := ((((_start at time zone _tz)::date + make_interval(months => _months))::date)::timestamp at time zone _tz);

  insert into public.platform_payments (org_id, plan_code, months, amount_gs, method, reference, note, period_start, period_end)
  values (_org, _plan, _months, _amount_gs, _method, nullif(trim(_reference), ''), nullif(trim(_note), ''), _start, _end);

  update public.subscriptions
  set status = 'active', plan_code = _plan, current_period_end = _end,
      requested_plan_code = null, requested_at = null, expired_at = null, updated_at = now()
  where org_id = _org;
  delete from public.org_modules where org_id = _org and source = 'trial';
  perform private.audit(_org, 'bo.payment_registered', 'platform_payments', _org,
    jsonb_build_object('plan', _plan, 'months', _months, 'amount_gs', _amount_gs));
  return jsonb_build_object('period_end', _end);
end;
$$;

-- Compatibilidad: activar = registrar un pago al precio de lista.
create or replace function public.bo_activate_plan(_org uuid, _plan text, _months int default 1) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public.bo_register_payment(_org, _plan, _months,
    (select price_gs from public.plans where code = _plan) * coalesce(_months, 1), 'transfer', null, null);
end;
$$;

-- Extender la prueba N días (hasta el fin del día). Solo negocios que nunca pagaron.
create or replace function public.bo_extend_trial(_org uuid, _days int) returns void
language plpgsql security definer set search_path = '' as $$
declare
  _s public.subscriptions;
begin
  perform private.assert_platform_admin();
  if _days is null or _days not between 1 and 60 then
    raise exception 'Entre 1 y 60 días' using errcode = 'P0001';
  end if;
  select * into _s from public.subscriptions where org_id = _org for update;
  if not found or _s.plan_code is not null then
    raise exception 'Solo se extiende una prueba (el negocio todavía no pagó)' using errcode = 'P0001';
  end if;
  update public.subscriptions
  set status = 'trialing',
      trial_ends_at = private.local_midnight_after(_org, greatest(coalesce(_s.trial_ends_at, now()), now()) - interval '1 second', _days),
      expired_at = null, trial_ending_notified_at = null, updated_at = now()
  where org_id = _org;
  perform private.audit(_org, 'bo.trial_extended', 'subscriptions', _org, jsonb_build_object('days', _days));
end;
$$;

-- Suspender (falta de pago, abuso). Se reactiva registrando un pago.
create function public.bo_suspend(_org uuid, _reason text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.assert_platform_admin();
  if length(trim(coalesce(_reason, ''))) < 3 then
    raise exception 'Escribí el motivo' using errcode = 'P0001';
  end if;
  update public.subscriptions set status = 'canceled', updated_at = now() where org_id = _org;
  perform private.audit(_org, 'bo.suspended', 'subscriptions', _org, jsonb_build_object('reason', trim(_reason)));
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
      'ends_at', public.subscription_ends_at(o.id), 'plan_code', s.plan_code,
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
                       from public.platform_payments p where p.org_id = o.id order by p.paid_at desc limit 1),
      'paid_total_gs', (select coalesce(sum(amount_gs), 0) from public.platform_payments p where p.org_id = o.id)
    ) order by s.requested_at desc nulls last, public.subscription_ends_at(o.id) nulls last)
    from public.organizations o join public.subscriptions s on s.org_id = o.id
  ), '[]'::jsonb);
end;
$$;

create function public.bo_list_payments(_org uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.assert_platform_admin();
  return coalesce((
    select jsonb_agg(jsonb_build_object('id', p.id, 'paid_at', p.paid_at, 'plan_code', p.plan_code, 'months', p.months,
      'amount_gs', p.amount_gs, 'method', p.method, 'reference', p.reference, 'note', p.note,
      'period_start', p.period_start, 'period_end', p.period_end) order by p.paid_at desc)
    from public.platform_payments p where p.org_id = _org
  ), '[]'::jsonb);
end;
$$;

-- Números del negocio Glød.
create function public.bo_metrics() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.assert_platform_admin();
  return jsonb_build_object(
    'mrr_gs', (select coalesce(sum(p.price_gs), 0) from public.subscriptions s join public.plans p on p.code = s.plan_code
               where public.subscription_phase(s.org_id) = 'active'),
    'collected_month_gs', (select coalesce(sum(amount_gs), 0) from public.platform_payments
                           where paid_at >= date_trunc('month', now() at time zone 'America/Asuncion') at time zone 'America/Asuncion'),
    'trials', (select count(*) from public.subscriptions s where public.subscription_phase(s.org_id) = 'trial'),
    'active', (select count(*) from public.subscriptions s where public.subscription_phase(s.org_id) = 'active'),
    'grace', (select count(*) from public.subscriptions s where public.subscription_phase(s.org_id) = 'grace'),
    'read_only', (select count(*) from public.subscriptions s where public.subscription_phase(s.org_id) = 'read_only'),
    'ending_7d', (select count(*) from public.subscriptions s
                  where public.subscription_phase(s.org_id) in ('trial', 'active')
                    and public.subscription_ends_at(s.org_id) < now() + interval '7 days')
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- Tarea diaria: fases derivadas de las fechas (aviso, vencido, cancelado)
-- ---------------------------------------------------------------------------
create or replace function private.subscription_tick() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  _ending int; _expired int; _canceled int;
begin
  with s as (
    update public.subscriptions set trial_ending_notified_at = now()
    where status = 'trialing' and plan_code is null and trial_ending_notified_at is null
      and trial_ends_at > now() and trial_ends_at <= now() + interval '2 days'
    returning org_id, trial_ends_at
  ), e as (
    insert into public.domain_events (org_id, name, payload)
    select org_id, 'trial.ending', jsonb_build_object('trial_ends_at', trial_ends_at) from s
    returning 1
  ) select count(*) into _ending from e;

  -- Venció (prueba o período): queda 'expired' (3 días de gracia operando, después solo lectura).
  with s as (
    update public.subscriptions set status = 'expired', expired_at = public.subscription_ends_at(org_id), updated_at = now()
    where status in ('trialing', 'active') and public.subscription_ends_at(org_id) <= now()
    returning org_id
  ) select count(*) into _expired from s;

  -- 10 días después del vencimiento (3 de gracia + 7 de solo lectura) → cancelado. Datos conservados.
  with s as (
    update public.subscriptions set status = 'canceled', updated_at = now()
    where status = 'expired' and public.subscription_ends_at(org_id) <= now() - interval '10 days'
    returning org_id
  ) select count(*) into _canceled from s;

  return jsonb_build_object('trial_ending', _ending, 'expired', _expired, 'canceled', _canceled);
end;
$$;

-- ---------------------------------------------------------------------------
-- Permisos
-- ---------------------------------------------------------------------------
do $$
declare f text;
begin
  foreach f in array array[
    'subscription_phase(uuid)', 'subscription_ends_at(uuid)',
    'bo_register_payment(uuid, text, int, bigint, public.platform_payment_method, text, text)',
    'bo_suspend(uuid, text)', 'bo_list_payments(uuid)', 'bo_metrics()'
  ] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
revoke all on function private.local_midnight_after(uuid, timestamptz, int) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Topes de límites: solo se evalúan para quien puede crear (dueño/encargado).
-- Antes el tope corría antes que RLS y le mostraba el límite a alguien de otro negocio.
-- ---------------------------------------------------------------------------
create or replace function private.enforce_branch_limit() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  _max int;
begin
  if not public.has_role(new.org_id, array['owner']::public.member_role[]) then
    return new; -- RLS decide (sin revelar el límite)
  end if;
  _max := public.org_limit(new.org_id, 'max_branches');
  if new.active and _max is not null and (
    select count(*) from public.branches where org_id = new.org_id and active and id <> new.id
  ) >= _max then
    raise exception 'Tu plan permite hasta % sucursal(es)', _max using errcode = 'P0001', hint = 'limit:max_branches';
  end if;
  return new;
end;
$$;

create or replace function private.enforce_staff_limit() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  _max int;
begin
  if not public.has_role(new.org_id, array['owner', 'manager']::public.member_role[]) then
    return new; -- RLS decide (sin revelar el límite)
  end if;
  _max := public.org_limit(new.org_id, 'max_staff');
  if new.active and _max is not null and (
    select count(*) from public.staff where org_id = new.org_id and active and id <> new.id
  ) >= _max then
    raise exception 'Tu plan permite hasta % barbero(s)', _max using errcode = 'P0001', hint = 'limit:max_staff';
  end if;
  return new;
end;
$$;
