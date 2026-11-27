-- Rebanada 4 · Cobro, stock y caja (docs/data-model.md "Cobro y caja").
-- Reglas: dinero en bigint (Gs.), snapshots en sale_items, sin borrado (anulación + movimientos
-- inversos), cobro idempotente por client_request_id, venta sin stock bloqueada (decisión 27/11/2026).

create type public.cash_session_status as enum ('open', 'closed');
create type public.cash_movement_kind as enum ('expense', 'withdrawal', 'deposit');
create type public.payment_method as enum ('cash', 'transfer', 'qr', 'card');
create type public.sale_status as enum ('completed', 'voided');
create type public.sale_item_type as enum ('service', 'product');

-- ---------------------------------------------------------------------------
-- Tablas
-- ---------------------------------------------------------------------------
create table public.cash_sessions (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id) on delete cascade,
  branch_id uuid not null,
  label text check (length(label) <= 40),
  status public.cash_session_status not null default 'open',
  opening_gs bigint not null check (opening_gs >= 0),
  opened_by uuid default auth.uid(),
  opened_at timestamptz not null default now(),
  closed_by uuid,
  closed_at timestamptz,
  expected_gs bigint,
  counted_gs bigint check (counted_gs >= 0),
  difference_gs bigint,
  note text check (length(note) <= 200),
  unique (id, org_id),
  foreign key (branch_id, org_id) references public.branches (id, org_id)
);
-- Una sola caja abierta por sucursal.
create unique index cash_sessions_one_open on public.cash_sessions (branch_id) where status = 'open';
create index cash_sessions_branch_idx on public.cash_sessions (branch_id, opened_at desc);

create table public.cash_movements (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id) on delete cascade,
  cash_session_id uuid not null,
  kind public.cash_movement_kind not null,
  amount_gs bigint not null check (amount_gs > 0),
  note text not null check (length(trim(note)) between 2 and 120),
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  foreign key (cash_session_id, org_id) references public.cash_sessions (id, org_id)
);
create index cash_movements_session_idx on public.cash_movements (cash_session_id);

create table public.sales (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id) on delete cascade,
  branch_id uuid not null,
  visit_id uuid,
  cash_session_id uuid not null,
  client_request_id uuid not null,
  total_gs bigint not null check (total_gs > 0),
  status public.sale_status not null default 'completed',
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  voided_at timestamptz,
  voided_by uuid,
  void_reason text check (length(void_reason) <= 200),
  unique (org_id, client_request_id),
  unique (id, org_id),
  foreign key (branch_id, org_id) references public.branches (id, org_id),
  foreign key (visit_id, org_id) references public.visits (id, org_id),
  foreign key (cash_session_id, org_id) references public.cash_sessions (id, org_id),
  check (status <> 'voided' or (voided_at is not null and void_reason is not null))
);
-- Un turno se cobra una sola vez (mientras la venta no esté anulada).
create unique index sales_one_per_visit on public.sales (visit_id) where status = 'completed' and visit_id is not null;
create index sales_session_idx on public.sales (cash_session_id, created_at);
create index sales_branch_day_idx on public.sales (branch_id, created_at desc);

create table public.sale_items (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id) on delete cascade,
  sale_id uuid not null,
  item_type public.sale_item_type not null,
  service_id uuid,
  product_id uuid,
  staff_id uuid,
  -- Snapshot al momento de la venta: cambios posteriores del catálogo no afectan.
  name_snapshot text not null,
  qty int not null check (qty between 1 and 99),
  unit_price_gs bigint not null check (unit_price_gs >= 0),
  unit_cost_gs bigint not null default 0 check (unit_cost_gs >= 0),
  commission_pct numeric(5, 2) not null default 0 check (commission_pct between 0 and 100),
  commission_gs bigint not null default 0 check (commission_gs >= 0),
  total_gs bigint not null check (total_gs >= 0),
  check ((item_type = 'service') = (service_id is not null)),
  check ((item_type = 'product') = (product_id is not null)),
  foreign key (sale_id, org_id) references public.sales (id, org_id),
  foreign key (service_id, org_id) references public.services (id, org_id),
  foreign key (product_id, org_id) references public.products (id, org_id),
  foreign key (staff_id, org_id) references public.staff (id, org_id)
);
create index sale_items_sale_idx on public.sale_items (sale_id);
create index sale_items_staff_idx on public.sale_items (staff_id);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id) on delete cascade,
  sale_id uuid not null,
  method public.payment_method not null,
  amount_gs bigint not null check (amount_gs > 0),
  -- Efectivo recibido (para el vuelto). Solo en efectivo.
  tendered_gs bigint check (tendered_gs >= amount_gs),
  created_at timestamptz not null default now(),
  check (tendered_gs is null or method = 'cash'),
  foreign key (sale_id, org_id) references public.sales (id, org_id)
);
create index payments_sale_idx on public.payments (sale_id);

-- ---------------------------------------------------------------------------
-- RLS: lectura para quien cobra (recepción y arriba); el barbero ve solo sus ítems.
-- Escritura: solo por RPC.
-- ---------------------------------------------------------------------------
alter table public.cash_sessions enable row level security;
alter table public.cash_movements enable row level security;
alter table public.sales enable row level security;
alter table public.sale_items enable row level security;
alter table public.payments enable row level security;

create function private.can_see_money(_org uuid, _branch uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.can_access_branch(_branch)
     and public.has_role(_org, array['owner', 'manager', 'reception']::public.member_role[]);
$$;
grant usage on schema private to authenticated;
revoke all on all functions in schema private from public, anon, authenticated;
grant execute on function private.can_see_money(uuid, uuid) to authenticated;

create policy cash_sessions_select on public.cash_sessions
  for select to authenticated using (private.can_see_money(org_id, branch_id));
create policy cash_movements_select on public.cash_movements
  for select to authenticated using (exists (
    select 1 from public.cash_sessions c where c.id = cash_session_id and private.can_see_money(c.org_id, c.branch_id)));
create policy sales_select on public.sales
  for select to authenticated using (private.can_see_money(org_id, branch_id));
create policy payments_select on public.payments
  for select to authenticated using (exists (
    select 1 from public.sales s where s.id = sale_id and private.can_see_money(s.org_id, s.branch_id)));
create policy sale_items_select on public.sale_items
  for select to authenticated using (
    exists (select 1 from public.sales s where s.id = sale_id and private.can_see_money(s.org_id, s.branch_id))
    or staff_id in (select id from public.staff where user_id = (select auth.uid()))
  );

revoke insert, update, delete on public.cash_sessions, public.cash_movements, public.sales,
  public.sale_items, public.payments from anon, authenticated;

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------
-- 50000 → 'Gs. 50.000' (para mensajes de error en español)
create function private.fmt_gs(_n bigint) returns text
language sql immutable set search_path = '' as $$
  select 'Gs. ' || replace(to_char(_n, 'FM999,999,999,999'), ',', '.');
$$;

create function private.assert_cashier(_branch uuid) returns uuid
language plpgsql stable security definer set search_path = '' as $$
declare
  _org uuid;
begin
  select org_id into _org from public.branches where id = _branch;
  if _org is null or not private.can_see_money(_org, _branch) then
    raise exception 'No tenés permiso para manejar la caja' using errcode = '42501';
  end if;
  if not public.org_can_write(_org) then
    raise exception 'Tu cuenta está en solo lectura' using errcode = '42501';
  end if;
  return _org;
end;
$$;

-- Efectivo esperado: fondo + cobros en efectivo (ventas vigentes) + ingresos − egresos − retiros.
create function public.cash_expected(_session uuid) returns bigint
language sql stable security definer set search_path = '' as $$
  select c.opening_gs
    + coalesce((select sum(p.amount_gs) from public.payments p join public.sales s on s.id = p.sale_id
                where s.cash_session_id = c.id and s.status = 'completed' and p.method = 'cash'), 0)
    + coalesce((select sum(case m.kind when 'deposit' then m.amount_gs else -m.amount_gs end)
                from public.cash_movements m where m.cash_session_id = c.id), 0)
  from public.cash_sessions c where c.id = _session;
$$;

-- ---------------------------------------------------------------------------
-- RPC: caja
-- ---------------------------------------------------------------------------
create function public.open_cash(_branch uuid, _opening_gs bigint, _label text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  _org uuid := private.assert_cashier(_branch);
  _id uuid;
begin
  if _opening_gs is null or _opening_gs < 0 then
    raise exception 'El fondo inicial no puede ser negativo' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.cash_sessions where branch_id = _branch and status = 'open') then
    raise exception 'Ya hay una caja abierta en esta sucursal' using errcode = 'P0001';
  end if;
  insert into public.cash_sessions (org_id, branch_id, label, opening_gs)
  values (_org, _branch, nullif(trim(_label), ''), _opening_gs) returning id into _id;
  perform private.audit(_org, 'cash.opened', 'cash_sessions', _id, jsonb_build_object('opening_gs', _opening_gs));
  return jsonb_build_object('id', _id, 'opening_gs', _opening_gs);
end;
$$;

create function public.add_cash_movement(_session uuid, _kind public.cash_movement_kind, _amount_gs bigint, _note text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  _c public.cash_sessions;
  _id uuid;
begin
  select * into _c from public.cash_sessions where id = _session for update;
  if not found then
    raise exception 'Esa caja no existe' using errcode = 'P0002';
  end if;
  perform private.assert_cashier(_c.branch_id);
  if _c.status <> 'open' then
    raise exception 'La caja ya está cerrada' using errcode = 'P0001';
  end if;
  if _amount_gs is null or _amount_gs <= 0 then
    raise exception 'El monto tiene que ser mayor a cero' using errcode = 'P0001';
  end if;
  if length(trim(coalesce(_note, ''))) < 2 then
    raise exception 'Escribí el motivo' using errcode = 'P0001';
  end if;
  insert into public.cash_movements (org_id, cash_session_id, kind, amount_gs, note)
  values (_c.org_id, _session, _kind, _amount_gs, trim(_note)) returning id into _id;
  perform private.audit(_c.org_id, 'cash.movement', 'cash_movements', _id,
    jsonb_build_object('kind', _kind, 'amount_gs', _amount_gs));
  return jsonb_build_object('id', _id, 'expected_gs', public.cash_expected(_session));
end;
$$;

create function public.close_cash(_session uuid, _counted_gs bigint, _note text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  _c public.cash_sessions;
  _expected bigint;
begin
  select * into _c from public.cash_sessions where id = _session for update;
  if not found then
    raise exception 'Esa caja no existe' using errcode = 'P0002';
  end if;
  perform private.assert_cashier(_c.branch_id);
  if _c.status <> 'open' then
    raise exception 'La caja ya está cerrada' using errcode = 'P0001';
  end if;
  if _counted_gs is null or _counted_gs < 0 then
    raise exception 'Ingresá el efectivo contado' using errcode = 'P0001';
  end if;
  _expected := public.cash_expected(_session);
  update public.cash_sessions
  set status = 'closed', closed_by = auth.uid(), closed_at = now(),
      expected_gs = _expected, counted_gs = _counted_gs, difference_gs = _counted_gs - _expected,
      note = nullif(trim(_note), '')
  where id = _session;
  perform private.audit(_c.org_id, 'cash.closed', 'cash_sessions', _session,
    jsonb_build_object('expected_gs', _expected, 'counted_gs', _counted_gs));
  perform private.emit_event(_c.org_id, 'cash.closed',
    jsonb_build_object('cash_session_id', _session, 'branch_id', _c.branch_id, 'difference_gs', _counted_gs - _expected));
  return jsonb_build_object('expected_gs', _expected, 'counted_gs', _counted_gs, 'difference_gs', _counted_gs - _expected);
end;
$$;

-- Resumen para la pantalla de cierre (security invoker: RLS aplica).
create function public.cash_summary(_session uuid) returns jsonb
language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object(
    'id', c.id, 'status', c.status, 'label', c.label, 'opening_gs', c.opening_gs, 'opened_at', c.opened_at,
    'closed_at', c.closed_at, 'counted_gs', c.counted_gs, 'difference_gs', c.difference_gs,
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
      select jsonb_agg(jsonb_build_object('id', m.id, 'kind', m.kind, 'amount_gs', m.amount_gs, 'note', m.note,
                                          'created_at', m.created_at) order by m.created_at)
      from public.cash_movements m where m.cash_session_id = c.id
    ), '[]'::jsonb)
  )
  from public.cash_sessions c where c.id = _session;
$$;

-- ---------------------------------------------------------------------------
-- RPC: cobrar (transaccional e idempotente)
--   _items:    [{"type":"service"|"product", "id": uuid, "qty": n, "staff_id": uuid|null}]
--   _payments: [{"method":"cash"|"transfer"|"qr"|"card", "amount": n, "tendered": n|null}]
-- Los precios salen del catálogo (nunca del cliente).
-- ---------------------------------------------------------------------------
create function public.complete_sale(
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
      and (select barber_can_charge from public.org_settings where org_id = _org);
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
      if _track then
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
    if _mode = 'none' or _staff is null then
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

-- ---------------------------------------------------------------------------
-- RPC: anular venta (dueño o encargado, con la caja todavía abierta)
-- ---------------------------------------------------------------------------
create function public.void_sale(_sale uuid, _reason text) returns jsonb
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
  if (select status from public.cash_sessions where id = _s.cash_session_id) <> 'open' then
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
    'open_cash(uuid, bigint, text)', 'add_cash_movement(uuid, public.cash_movement_kind, bigint, text)',
    'close_cash(uuid, bigint, text)', 'cash_summary(uuid)', 'cash_expected(uuid)',
    'complete_sale(uuid, uuid, jsonb, jsonb, uuid)', 'void_sale(uuid, text)'
  ] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;

-- Toda función nueva del esquema private nace sin permiso de ejecución pública.
alter default privileges in schema private revoke execute on functions from public;
