-- Ventas y caja: historial por día, cierres anteriores y anular movimientos de caja.
-- Además: cash_expected exige permiso, y cobrar/anular ya no se cruza con un cierre en curso.

-- ---------------------------------------------------------------------------
-- Movimientos anulables (sin borrado: estado + motivo + auditoría)
-- ---------------------------------------------------------------------------
alter table public.cash_movements
  add column voided_at timestamptz,
  add column voided_by uuid,
  add column void_reason text check (length(void_reason) <= 200),
  add constraint cash_movements_void_reason check (voided_at is null or void_reason is not null);

-- Nombre para mostrar de quien cobró, abrió o cerró. Interna: solo la usan las RPC de abajo.
create function private.user_name(_user uuid) returns text
language sql stable security definer set search_path = '' as $$
  select coalesce(nullif(trim(u.raw_user_meta_data ->> 'full_name'), ''), split_part(u.email, '@', 1))
  from auth.users u where u.id = _user;
$$;
revoke all on function private.user_name(uuid) from public, anon, authenticated;

-- Solo quien maneja la plata de esa sucursal (antes alcanzaba con conocer el id de la caja).
create or replace function public.cash_expected(_session uuid) returns bigint
language sql stable security definer set search_path = '' as $$
  select c.opening_gs
    + coalesce((select sum(p.amount_gs) from public.payments p join public.sales s on s.id = p.sale_id
                where s.cash_session_id = c.id and s.status = 'completed' and p.method = 'cash'), 0)
    + coalesce((select sum(case m.kind when 'deposit' then m.amount_gs else -m.amount_gs end)
                from public.cash_movements m where m.cash_session_id = c.id and m.voided_at is null), 0)
  from public.cash_sessions c
  where c.id = _session and private.can_see_money(c.org_id, c.branch_id);
$$;

-- Resumen de una caja. Definer (por los nombres) con el mismo permiso que la RLS de cash_sessions.
create or replace function public.cash_summary(_session uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'id', c.id, 'status', c.status, 'label', c.label, 'opening_gs', c.opening_gs, 'opened_at', c.opened_at,
    'closed_at', c.closed_at, 'counted_gs', c.counted_gs, 'difference_gs', c.difference_gs, 'note', c.note,
    'opened_by', private.user_name(c.opened_by), 'closed_by', private.user_name(c.closed_by),
    'expected_gs', coalesce(c.expected_gs, public.cash_expected(c.id)),
    'by_method', (
      select jsonb_object_agg(m.method, coalesce(t.total, 0))
      from unnest(enum_range(null::public.payment_method)) as m (method)
      left join (
        select p.method, sum(p.amount_gs) as total
        from public.payments p join public.sales s on s.id = p.sale_id
        where s.cash_session_id = c.id and s.status = 'completed'
        group by p.method
      ) t on t.method = m.method
    ),
    'sales_count', (select count(*) from public.sales s where s.cash_session_id = c.id and s.status = 'completed'),
    'movements', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', m.id, 'kind', m.kind, 'amount_gs', m.amount_gs, 'note', m.note, 'created_at', m.created_at,
        'created_by', private.user_name(m.created_by), 'voided_at', m.voided_at,
        'voided_by', private.user_name(m.voided_by), 'void_reason', m.void_reason) order by m.created_at)
      from public.cash_movements m where m.cash_session_id = c.id
    ), '[]'::jsonb)
  )
  from public.cash_sessions c
  where c.id = _session and private.can_see_money(c.org_id, c.branch_id);
$$;

-- ---------------------------------------------------------------------------
-- Anular un egreso, retiro o ingreso (dueño o encargado, con la caja todavía abierta)
-- ---------------------------------------------------------------------------
create function public.void_cash_movement(_movement uuid, _reason text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  _m public.cash_movements;
  _c public.cash_sessions;
begin
  -- Primero se bloquea la caja (igual que el cierre) y recién después se lee el movimiento.
  select c.* into _c from public.cash_sessions c
  where c.id = (select cash_session_id from public.cash_movements where id = _movement) for update;
  if not found or not private.can_see_money(_c.org_id, _c.branch_id) then
    raise exception 'Ese movimiento no existe' using errcode = 'P0002';
  end if;
  if not public.has_role(_c.org_id, array['owner', 'manager']::public.member_role[]) then
    raise exception 'Solo el dueño o el encargado pueden anular movimientos' using errcode = '42501';
  end if;
  if not public.org_can_write(_c.org_id) then
    raise exception 'Tu cuenta está en solo lectura' using errcode = '42501';
  end if;
  if _c.status <> 'open' then
    raise exception 'La caja de ese movimiento ya está cerrada' using errcode = 'P0001';
  end if;
  select * into _m from public.cash_movements where id = _movement;
  if _m.voided_at is not null then
    raise exception 'Ese movimiento ya está anulado' using errcode = 'P0001';
  end if;
  if length(trim(coalesce(_reason, ''))) < 3 then
    raise exception 'Escribí el motivo de la anulación' using errcode = 'P0001';
  end if;

  update public.cash_movements set voided_at = now(), voided_by = auth.uid(), void_reason = trim(_reason)
  where id = _movement;
  perform private.audit(_c.org_id, 'cash.movement_voided', 'cash_movements', _movement,
    jsonb_build_object('kind', _m.kind, 'amount_gs', _m.amount_gs, 'reason', trim(_reason)));
  return jsonb_build_object('id', _movement, 'expected_gs', public.cash_expected(_c.id));
end;
$$;

-- ---------------------------------------------------------------------------
-- Ventas de un día (zona horaria del negocio) o de una caja. Nunca las dos, nunca un rango:
-- los totales de semana y mes son de los reportes avanzados. Sin costos ni comisiones.
-- ---------------------------------------------------------------------------
create function public.list_sales(_branch uuid, _date date default null, _session uuid default null) returns jsonb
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
      'ticket_no', v.ticket_no, 'customer_name', v.customer_name,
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

-- Cierres anteriores, del más nuevo al más viejo. Para seguir: _before = closed_at del último.
create function public.list_cash_closings(_branch uuid, _before timestamptz default null, _limit int default 20)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  _org uuid;
begin
  select org_id into _org from public.branches where id = _branch;
  if _org is null or not private.can_see_money(_org, _branch) then
    raise exception 'No tenés permiso para ver los cierres' using errcode = '42501';
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', c.id, 'label', c.label, 'opened_at', c.opened_at, 'closed_at', c.closed_at,
      'opened_by', private.user_name(c.opened_by), 'closed_by', private.user_name(c.closed_by),
      'expected_gs', c.expected_gs, 'counted_gs', c.counted_gs, 'difference_gs', c.difference_gs, 'note', c.note
    ) order by c.closed_at desc)
    from (
      select * from public.cash_sessions
      where branch_id = _branch and status = 'closed' and (_before is null or closed_at < _before)
      order by closed_at desc limit least(greatest(coalesce(_limit, 20), 1), 50)
    ) c
  ), '[]'::jsonb);
end;
$$;
create index cash_sessions_closed_idx on public.cash_sessions (branch_id, closed_at desc) where status = 'closed';

-- ---------------------------------------------------------------------------
-- Cobrar y anular no se cruzan con un cierre en curso.
-- Único cambio en las dos funciones: la caja se lee con "for share".
-- ---------------------------------------------------------------------------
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

  -- "for share": si alguien está cerrando la caja, espera y vuelve a mirar si sigue abierta.
  select id into _session from public.cash_sessions where branch_id = _branch and status = 'open' for share;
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

create or replace function public.void_sale(_sale uuid, _reason text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  _s public.sales;
  _it public.sale_items;
begin
  select * into _s from public.sales where id = _sale for update;
  if not found or not public.can_access_branch(_s.branch_id) then
    raise exception 'Esa venta no existe' using errcode = 'P0002';
  end if;
  if not public.has_role(_s.org_id, array['owner', 'manager']::public.member_role[]) then
    raise exception 'Solo el dueño o el encargado pueden anular ventas' using errcode = '42501';
  end if;
  if not public.org_can_write(_s.org_id) then
    raise exception 'Tu cuenta está en solo lectura' using errcode = '42501';
  end if;
  if _s.status = 'voided' then
    raise exception 'Esa venta ya está anulada' using errcode = 'P0001';
  end if;
  -- "for share": no se cruza con un cierre en curso (el esperado quedaría mal).
  perform 1 from public.cash_sessions where id = _s.cash_session_id and status = 'open' for share;
  if not found then
    raise exception 'La caja de esa venta ya está cerrada' using errcode = 'P0001';
  end if;
  if length(trim(coalesce(_reason, ''))) < 3 then
    raise exception 'Escribí el motivo de la anulación' using errcode = 'P0001';
  end if;

  -- Devuelve el stock con movimientos inversos.
  for _it in select * from public.sale_items where sale_id = _sale and item_type = 'product' loop
    if exists (select 1 from public.stock_movements where ref_id = _sale and product_id = _it.product_id and reason = 'sale') then
      update public.stock_levels set qty = qty + _it.qty, updated_at = now()
      where branch_id = _s.branch_id and product_id = _it.product_id;
      insert into public.stock_movements (org_id, branch_id, product_id, qty_delta, reason, ref_id)
      values (_s.org_id, _s.branch_id, _it.product_id, _it.qty, 'void', _sale);
    end if;
  end loop;

  update public.sales set status = 'voided', voided_at = now(), voided_by = auth.uid(), void_reason = trim(_reason)
  where id = _sale;
  -- El turno vuelve a estar pendiente de cobro (para cobrarlo bien).
  if _s.visit_id is not null then
    update public.visits set status = 'pending_payment' where id = _s.visit_id;
  end if;

  perform private.audit(_s.org_id, 'sale.voided', 'sales', _sale, jsonb_build_object('reason', trim(_reason)));
  perform private.emit_event(_s.org_id, 'sale.voided', jsonb_build_object('sale_id', _sale, 'branch_id', _s.branch_id));
  return jsonb_build_object('sale_id', _sale, 'status', 'voided');
end;
$$;

do $$
declare f text;
begin
  foreach f in array array[
    'void_cash_movement(uuid, text)', 'list_sales(uuid, date, uuid)', 'list_cash_closings(uuid, timestamptz, int)'
  ] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
