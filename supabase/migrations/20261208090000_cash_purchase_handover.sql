-- Caja (plan 07/12/2026, entregas 3 y 5):
-- · Compra de mercadería: un egreso de caja que además suma stock (dueño, encargado y cajero).
--   Los movimientos de stock quedan vinculados al egreso (ref_id) y anularlo los revierte.
-- · Efectivo en manos de barberos: lo que el barbero cobró en efectivo desde su celular está en su
--   bolsillo hasta que lo entrega. La caja lo muestra y registra la entrega (sin cambiar el esperado).

-- ---------------------------------------------------------------------------
-- Entregas de efectivo del barbero a la caja
-- ---------------------------------------------------------------------------
create table public.cash_handovers (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id) on delete cascade,
  cash_session_id uuid not null,
  staff_id uuid not null,
  amount_gs bigint not null check (amount_gs > 0),
  received_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  foreign key (cash_session_id, org_id) references public.cash_sessions (id, org_id),
  foreign key (staff_id, org_id) references public.staff (id, org_id)
);
create index cash_handovers_session_idx on public.cash_handovers (cash_session_id);
alter table public.cash_handovers enable row level security;

-- Lectura: quien ve la plata de esa sucursal. Escritura: solo por RPC.
create policy cash_handovers_select on public.cash_handovers
  for select to authenticated using (
    exists (select 1 from public.cash_sessions c where c.id = cash_session_id and private.can_see_money(c.org_id, c.branch_id))
  );
grant select on public.cash_handovers to authenticated;

-- Efectivo cobrado por cada barbero (con rol barbero) en una caja y cuánto ya entregó.
create function private.barber_cash(_session uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
           'staff_id', x.staff_id, 'name', x.name, 'collected_gs', x.collected, 'handed_gs', x.handed,
           'pending_gs', x.collected - x.handed) order by x.name), '[]'::jsonb)
  from (
    select st.id as staff_id, st.display_name as name,
      coalesce((select sum(p.amount_gs) from public.payments p join public.sales s on s.id = p.sale_id
                where s.cash_session_id = c.id and s.status = 'completed' and p.method = 'cash'
                  and s.created_by = st.user_id), 0) as collected,
      coalesce((select sum(h.amount_gs) from public.cash_handovers h
                where h.cash_session_id = c.id and h.staff_id = st.id), 0) as handed
    from public.cash_sessions c
    join public.staff st on st.branch_id = c.branch_id and st.user_id is not null
    where c.id = _session
      and exists (select 1 from public.memberships m where m.org_id = c.org_id and m.user_id = st.user_id and m.role = 'barber')
  ) x
  where x.collected > 0 or x.handed > 0;
$$;

create function public.receive_barber_cash(_session uuid, _staff uuid, _amount_gs bigint) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  _c public.cash_sessions;
  _pending bigint;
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
  select (x ->> 'pending_gs')::bigint into _pending
  from jsonb_array_elements(private.barber_cash(_session)) x where (x ->> 'staff_id')::uuid = _staff;
  if _amount_gs is null or _amount_gs <= 0 then
    raise exception 'El monto tiene que ser mayor a cero' using errcode = 'P0001';
  end if;
  if _amount_gs > coalesce(_pending, 0) then
    raise exception 'Ese barbero tiene % para entregar', private.fmt_gs(coalesce(_pending, 0)) using errcode = 'P0001';
  end if;
  insert into public.cash_handovers (org_id, cash_session_id, staff_id, amount_gs)
  values (_c.org_id, _session, _staff, _amount_gs) returning id into _id;
  perform private.audit(_c.org_id, 'cash.handover', 'cash_handovers', _id,
    jsonb_build_object('staff_id', _staff, 'amount_gs', _amount_gs));
  return private.barber_cash(_session);
end;
$$;

-- ---------------------------------------------------------------------------
-- Compra de mercadería desde la caja: egreso + stock, en una transacción.
-- _items: [{"product_id": uuid, "qty": n}]
-- ---------------------------------------------------------------------------
create function public.register_stock_purchase(_session uuid, _amount_gs bigint, _note text, _items jsonb)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  _c public.cash_sessions;
  _id uuid;
  _item jsonb;
  _qty int;
  _product uuid;
begin
  select * into _c from public.cash_sessions where id = _session for update;
  if not found then
    raise exception 'Esa caja no existe' using errcode = 'P0002';
  end if;
  perform private.assert_cashier(_c.branch_id);
  if _c.status <> 'open' then
    raise exception 'La caja ya está cerrada' using errcode = 'P0001';
  end if;
  if not public.has_module(_c.org_id, 'inventory') then
    raise exception 'El control de stock está disponible en el plan Pro' using errcode = '42501', hint = 'module:inventory';
  end if;
  if _amount_gs is null or _amount_gs <= 0 then
    raise exception 'El monto tiene que ser mayor a cero' using errcode = 'P0001';
  end if;
  if jsonb_typeof(_items) <> 'array' or jsonb_array_length(_items) = 0 then
    raise exception 'Cargá al menos un producto' using errcode = 'P0001';
  end if;

  insert into public.cash_movements (org_id, cash_session_id, kind, amount_gs, note)
  values (_c.org_id, _session, 'expense', _amount_gs,
          case when length(trim(coalesce(_note, ''))) < 2 then 'Compra de mercadería' else left(trim(_note), 120) end)
  returning id into _id;

  for _item in select * from jsonb_array_elements(_items) loop
    _product := (_item ->> 'product_id')::uuid;
    _qty := (_item ->> 'qty')::int;
    if _qty is null or _qty <= 0 then
      raise exception 'La cantidad tiene que ser mayor a cero' using errcode = 'P0001';
    end if;
    if not exists (select 1 from public.products where id = _product and org_id = _c.org_id and track_stock) then
      raise exception 'Hay un producto que no lleva control de stock' using errcode = 'P0001';
    end if;
    insert into public.stock_levels (org_id, branch_id, product_id, qty)
    values (_c.org_id, _c.branch_id, _product, 0) on conflict (branch_id, product_id) do nothing;
    update public.stock_levels set qty = qty + _qty, updated_at = now()
    where branch_id = _c.branch_id and product_id = _product;
    insert into public.stock_movements (org_id, branch_id, product_id, qty_delta, reason, note, ref_id)
    values (_c.org_id, _c.branch_id, _product, _qty, 'purchase', 'Compra desde la caja', _id);
  end loop;

  perform private.audit(_c.org_id, 'cash.stock_purchase', 'cash_movements', _id,
    jsonb_build_object('amount_gs', _amount_gs, 'items', jsonb_array_length(_items)));
  return jsonb_build_object('id', _id, 'expected_gs', public.cash_expected(_session));
end;
$$;

-- ---------------------------------------------------------------------------
-- Anular un movimiento: si fue una compra de mercadería, el stock vuelve atrás (movimiento inverso).
-- ---------------------------------------------------------------------------
create or replace function public.void_cash_movement(_movement uuid, _reason text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  _m public.cash_movements;
  _c public.cash_sessions;
  _s record;
begin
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

  for _s in
    select sm.product_id, sum(sm.qty_delta)::int as qty, p.name
    from public.stock_movements sm join public.products p on p.id = sm.product_id
    where sm.ref_id = _movement and sm.reason = 'purchase'
    group by sm.product_id, p.name
  loop
    if (select qty from public.stock_levels where branch_id = _c.branch_id and product_id = _s.product_id for update) < _s.qty then
      raise exception 'Ya se vendió parte de % de esa compra: corregí el stock en Productos', _s.name using errcode = 'P0001';
    end if;
    update public.stock_levels set qty = qty - _s.qty, updated_at = now()
    where branch_id = _c.branch_id and product_id = _s.product_id;
    insert into public.stock_movements (org_id, branch_id, product_id, qty_delta, reason, note, ref_id)
    values (_c.org_id, _c.branch_id, _s.product_id, -_s.qty, 'void', 'Compra anulada', _movement);
  end loop;

  update public.cash_movements set voided_at = now(), voided_by = auth.uid(), void_reason = trim(_reason)
  where id = _movement;
  perform private.audit(_c.org_id, 'cash.movement_voided', 'cash_movements', _movement,
    jsonb_build_object('kind', _m.kind, 'amount_gs', _m.amount_gs, 'reason', trim(_reason)));
  return jsonb_build_object('id', _movement, 'expected_gs', public.cash_expected(_c.id));
end;
$$;

-- ---------------------------------------------------------------------------
-- Resumen de caja: + qué mercadería trajo cada compra y el efectivo en manos de barberos.
-- ---------------------------------------------------------------------------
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
        'voided_by', private.user_name(m.voided_by), 'void_reason', m.void_reason,
        'items', coalesce((
          select jsonb_agg(jsonb_build_object('name', p.name, 'qty', sm.qty_delta) order by p.name)
          from public.stock_movements sm join public.products p on p.id = sm.product_id
          where sm.ref_id = m.id and sm.reason = 'purchase'
        ), '[]'::jsonb)) order by m.created_at)
      from public.cash_movements m where m.cash_session_id = c.id
    ), '[]'::jsonb),
    'barber_cash', private.barber_cash(c.id)
  )
  from public.cash_sessions c
  where c.id = _session and private.can_see_money(c.org_id, c.branch_id);
$$;

revoke all on function private.barber_cash(uuid) from public, anon, authenticated;
do $$
declare f text;
begin
  foreach f in array array[
    'receive_barber_cash(uuid, uuid, bigint)', 'register_stock_purchase(uuid, bigint, text, jsonb)'
  ] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
