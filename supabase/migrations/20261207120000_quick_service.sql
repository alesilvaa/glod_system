-- Atención rápida y cobro del barbero (plan 07/12/2026, entregas 1 a 3).
-- · Turnos "sin espera" (walk_in): el local está vacío y se atiende directo, pero queda un turno real
--   con número, para que cuente igual en reportes, comisiones, historial del cliente y "Mi día".
-- · "Atender" en un toque: call_next(_start => true) llama y empieza a la vez (la TV lo anuncia igual).
-- · Terminar y cobrar en una sola transacción (finish_and_charge) y registrar + cobrar (register_service).
-- · El barbero cobra en todos los planes (lo decide el dueño con barber_can_charge, prendido por defecto).
--
-- Nota: 'walk_in' es un valor nuevo del enum; dentro de esta migración se compara siempre como texto
-- (source::text) para no usarlo antes de que se confirme la transacción.

alter type public.visit_source add value if not exists 'walk_in';

-- ---------------------------------------------------------------------------
-- Cobro del barbero: ya no es una función del plan Pro.
-- ---------------------------------------------------------------------------
update public.modules set is_core = true, name = 'Cobro desde el celular del barbero' where code = 'barber_charge';
delete from public.plan_modules where module_code = 'barber_charge';
alter table public.org_settings alter column barber_can_charge set default true;
-- Negocios todavía en prueba: se prende para que vean el flujo completo (el dueño lo puede apagar).
update public.org_settings s set barber_can_charge = true
where public.subscription_phase(s.org_id) = 'trial';

-- ¿El usuario actual puede cobrar lo que hizo el barbero _staff? (el barbero, solo lo suyo y si el dueño lo permite)
create function private.can_charge_as_barber(_org uuid, _staff uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select _staff is not null
     and private.is_self_staff(_staff)
     and coalesce((select barber_can_charge from public.org_settings where org_id = _org), false);
$$;

-- ---------------------------------------------------------------------------
-- Alta de un turno (compartida): cliente, numeración atómica e inserción.
-- create_visit la usa con 'counter'; start_walk_in y register_service con 'walk_in'.
-- ---------------------------------------------------------------------------
create function private.insert_visit(
  _org uuid, _branch uuid, _name text, _phone text, _requested_staff uuid, _service uuid,
  _customer uuid, _source text, _served_by uuid default null, _status public.visit_status default 'waiting'
) returns public.visits
language plpgsql security definer set search_path = '' as $$
declare
  _date date := public.branch_service_date(_branch);
  _p text := nullif(regexp_replace(coalesce(_phone, ''), '[^0-9]', '', 'g'), '');
  _n text := trim(coalesce(_name, ''));
  _c public.customers;
  _cid uuid;
  _no int;
  _v public.visits;
  _now timestamptz := now();
begin
  if _customer is not null then
    select * into _c from public.customers where id = _customer and org_id = _org and forgotten_at is null;
    if not found then
      raise exception 'Ese cliente no existe' using errcode = 'P0001';
    end if;
    _cid := _c.id;
    _n := coalesce(nullif(_n, ''), _c.name);
    _p := _c.phone;
  end if;
  if length(_n) = 0 then
    raise exception 'Ingresá el nombre del cliente' using errcode = 'P0001';
  end if;
  if _p is not null and length(_p) not between 6 and 15 then
    raise exception 'El celular no es válido' using errcode = 'P0001';
  end if;
  if _requested_staff is not null and not exists (
    select 1 from public.staff where id = _requested_staff and branch_id = _branch and active
  ) then
    raise exception 'Ese barbero no atiende en esta sucursal' using errcode = 'P0001';
  end if;
  if _service is not null and not exists (
    select 1 from public.services where id = _service and org_id = _org and active
  ) then
    raise exception 'Ese servicio no está disponible' using errcode = 'P0001';
  end if;

  if _cid is null then
    _cid := private.link_customer(_org, _n, _p, 'counter');
  end if;
  if _cid is not null then
    _p := (select phone from public.customers where id = _cid);
  end if;

  insert into public.queue_counters (org_id, branch_id, service_date, last_no)
  values (_org, _branch, _date, 1)
  on conflict (branch_id, service_date)
  do update set last_no = public.queue_counters.last_no + 1
  returning last_no into _no;

  insert into public.visits (org_id, branch_id, service_date, ticket_no, customer_name, customer_phone,
                             requested_staff_id, estimated_service_id, source, customer_id,
                             status, served_by_staff_id, started_at)
  values (_org, _branch, _date, _no, _n, _p, _requested_staff, _service, _source::public.visit_source, _cid,
          _status, _served_by, case when _status = 'in_service' then _now end)
  returning * into _v;

  perform private.audit(_org, 'visit.created', 'visits', _v.id, jsonb_build_object('ticket_no', _no, 'source', _source));
  perform private.emit_event(_org, 'visit.created', jsonb_build_object('visit_id', _v.id, 'branch_id', _branch));
  return _v;
end;
$$;

create or replace function public.create_visit(
  _branch uuid,
  _customer_name text,
  _customer_phone text default null,
  _requested_staff uuid default null,
  _service uuid default null,
  _customer uuid default null
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  _org uuid := private.assert_queue_access(_branch);
begin
  if not public.has_module(_org, 'queue') then
    raise exception 'La fila no está habilitada' using errcode = '42501';
  end if;
  return private.visit_json(private.insert_visit(_org, _branch, _customer_name, _customer_phone,
                                                  _requested_staff, _service, _customer, 'counter'));
end;
$$;

-- ---------------------------------------------------------------------------
-- "Atender ya" / "Atender cliente": sin pasar por la fila, el barbero queda atendiendo.
-- ---------------------------------------------------------------------------
create function public.start_walk_in(
  _staff uuid,
  _customer_name text default null,
  _customer_phone text default null,
  _service uuid default null,
  _customer uuid default null
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  _branch uuid;
  _org uuid;
  _v public.visits;
begin
  select branch_id into _branch from public.staff where id = _staff and active;
  if _branch is null then
    raise exception 'Ese barbero no está activo' using errcode = 'P0001';
  end if;
  _org := private.assert_queue_access(_branch, _staff);

  perform 1 from public.staff where id = _staff for update;
  if exists (select 1 from public.visits where served_by_staff_id = _staff and status in ('called', 'in_service')) then
    raise exception 'Terminá el turno actual antes de atender a otro' using errcode = 'P0001';
  end if;

  _v := private.insert_visit(_org, _branch, coalesce(nullif(trim(coalesce(_customer_name, '')), ''), 'Cliente'),
                             _customer_phone, null, _service, _customer, 'walk_in', _staff, 'in_service');
  update public.staff set status = 'busy' where id = _staff;
  perform private.audit(_org, 'visit.started', 'visits', _v.id, jsonb_build_object('walk_in', true));
  return private.visit_json(_v);
end;
$$;

-- ---------------------------------------------------------------------------
-- Llamar al siguiente; con _start = true, además empieza (un solo toque para el barbero).
-- called_at = started_at marca "empezó al llamarlo": la TV y el cliente lo ven como "¡Te llaman!" un rato.
-- ---------------------------------------------------------------------------
drop function public.call_next(uuid);
create function public.call_next(_staff uuid, _start boolean default false) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  _branch uuid;
  _org uuid;
  _v public.visits;
  _now timestamptz := now();
begin
  select branch_id into _branch from public.staff where id = _staff and active;
  if _branch is null then
    raise exception 'Ese barbero no está activo' using errcode = 'P0001';
  end if;
  _org := private.assert_queue_access(_branch, _staff);

  perform 1 from public.staff where id = _staff for update;
  if exists (select 1 from public.visits where served_by_staff_id = _staff and status in ('called', 'in_service')) then
    raise exception 'Terminá el turno actual antes de llamar a otro' using errcode = 'P0001';
  end if;

  select * into _v from public.visits
  where branch_id = _branch
    and service_date = public.branch_service_date(_branch)
    and status = 'waiting'
    and (requested_staff_id is null or requested_staff_id = _staff)
  order by ticket_no
  limit 1
  for update skip locked;

  if not found then
    return null;
  end if;

  update public.visits
  set status = case when _start then 'in_service'::public.visit_status else 'called'::public.visit_status end,
      served_by_staff_id = _staff, called_at = _now, started_at = case when _start then _now end
  where id = _v.id returning * into _v;
  update public.staff set status = 'busy' where id = _staff;

  perform private.audit(_org, 'visit.called', 'visits', _v.id, jsonb_build_object('staff_id', _staff, 'started', _start));
  perform private.emit_event(_org, 'visit.called',
    jsonb_build_object('visit_id', _v.id, 'branch_id', _branch, 'staff_id', _staff, 'ticket_no', _v.ticket_no));
  return private.visit_json(_v);
end;
$$;

-- "No vino" y "Volver a la fila" también valen recién empezado (el barbero lo llamó y empezó de un toque).
create or replace function public.mark_no_show(_visit uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  _v public.visits := private.lock_visit(_visit);
  _org uuid := private.assert_queue_access(_v.branch_id, _v.served_by_staff_id);
begin
  if not (_v.status = 'called' or (_v.status = 'in_service' and _v.source::text <> 'walk_in')) then
    raise exception 'Solo un turno llamado puede marcarse como que no vino' using errcode = 'P0001';
  end if;
  update public.visits set status = 'no_show', cancelled_at = now() where id = _visit returning * into _v;
  update public.staff set status = 'available' where id = _v.served_by_staff_id and status = 'busy';
  perform private.audit(_org, 'visit.no_show', 'visits', _visit);
  return private.visit_json(_v);
end;
$$;

create or replace function public.requeue_visit(_visit uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  _v public.visits := private.lock_visit(_visit);
  _org uuid := private.assert_queue_access(_v.branch_id, _v.served_by_staff_id);
  _staff uuid := _v.served_by_staff_id;
begin
  if not (_v.status = 'called' or (_v.status = 'in_service' and _v.source::text <> 'walk_in')) then
    raise exception 'Solo un turno llamado puede volver a la fila' using errcode = 'P0001';
  end if;
  update public.visits set status = 'waiting', served_by_staff_id = null, called_at = null, started_at = null
  where id = _visit returning * into _v;
  update public.staff set status = 'available' where id = _staff and status = 'busy';
  perform private.audit(_org, 'visit.requeued', 'visits', _visit);
  return private.visit_json(_v);
end;
$$;

-- Llamado (o llamado y empezado hace menos de 90 s): lo que la TV y el cliente ven como "¡Te llaman!".
create function private.is_calling(_v public.visits) returns boolean
language sql stable set search_path = '' as $$
  select _v.status = 'called'
      or (_v.status = 'in_service' and _v.source::text <> 'walk_in'
          and _v.started_at = _v.called_at and _v.called_at > now() - interval '90 seconds');
$$;

create or replace function public.get_display_state(_display_token text) returns jsonb
language sql stable security definer set search_path = '' as $$
  with b as (
    select b.*, o.name as org_name, o.slug, public.branch_service_date(b.id) as d
    from public.branches b join public.organizations o on o.id = b.org_id
    where b.display_token = _display_token and b.active
  )
  select jsonb_build_object(
    'org_name', b.org_name, 'branch_name', b.name, 'slug', b.slug, 'qr_enabled', b.qr_checkin_enabled, 'now', now(),
    'calling', coalesce((
      select jsonb_agg(jsonb_build_object('ticket_no', v.ticket_no, 'name', private.public_name(v.customer_name),
                                          'staff', s.display_name, 'chair', s.chair_label, 'photo_url', s.photo_url) order by v.called_at desc)
      from public.visits v left join public.staff s on s.id = v.served_by_staff_id
      where v.branch_id = b.id and v.service_date = b.d and private.is_calling(v)
    ), '[]'::jsonb),
    'in_service', coalesce((
      select jsonb_agg(jsonb_build_object('ticket_no', v.ticket_no, 'name', private.public_name(v.customer_name),
                                          'staff', s.display_name, 'chair', s.chair_label, 'photo_url', s.photo_url)
                       order by s.chair_label nulls last)
      from public.visits v left join public.staff s on s.id = v.served_by_staff_id
      where v.branch_id = b.id and v.service_date = b.d and v.status = 'in_service' and not private.is_calling(v)
    ), '[]'::jsonb),
    'waiting_count', (select count(*) from public.visits v where v.branch_id = b.id and v.service_date = b.d and v.status = 'waiting'),
    'next', coalesce((
      select jsonb_agg(x order by (x ->> 'ticket_no')::int) from (
        select jsonb_build_object('ticket_no', v.ticket_no, 'name', private.public_name(v.customer_name),
                                  'staff', (select display_name from public.staff where id = v.requested_staff_id),
                                  'wait_min', private.estimate_wait(b.id, v.ticket_no, v.requested_staff_id)) as x
        from public.visits v where v.branch_id = b.id and v.service_date = b.d and v.status = 'waiting'
        order by v.ticket_no limit 6
      ) q
    ), '[]'::jsonb)
  )
  from b;
$$;

create or replace function public.get_visit_status(_token text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'ticket_no', v.ticket_no, 'name', private.public_name(v.customer_name),
    'status', case when private.is_calling(v) then 'called'::public.visit_status else v.status end,
    'org_name', o.name, 'slug', o.slug, 'branch_name', b.name,
    'requested_staff', (select display_name from public.staff where id = v.requested_staff_id),
    'served_by', (select jsonb_build_object('name', s.display_name, 'chair', s.chair_label) from public.staff s where s.id = v.served_by_staff_id),
    'ahead', case when v.status = 'waiting' then (
      select count(*) from public.visits w
      where w.branch_id = v.branch_id and w.service_date = v.service_date and w.status = 'waiting' and w.ticket_no < v.ticket_no
        and (v.requested_staff_id is null or w.requested_staff_id is null or w.requested_staff_id = v.requested_staff_id)
    ) end,
    'wait_min', case when v.status = 'waiting' then private.estimate_wait(v.branch_id, v.ticket_no, v.requested_staff_id) end,
    'now_serving', (
      select jsonb_build_object('ticket_no', w.ticket_no, 'chair', s.chair_label)
      from public.visits w left join public.staff s on s.id = w.served_by_staff_id
      where w.branch_id = v.branch_id and w.service_date = v.service_date and w.status in ('in_service', 'called')
        and w.source::text <> 'walk_in'
      order by w.called_at desc nulls last limit 1
    ),
    'is_today', v.service_date = public.branch_service_date(v.branch_id),
    'can_cancel', v.status = 'waiting' and v.service_date = public.branch_service_date(v.branch_id)
  )
  from public.visits v
  join public.branches b on b.id = v.branch_id
  join public.organizations o on o.id = v.org_id
  where v.public_token = _token;
$$;

-- ---------------------------------------------------------------------------
-- Cobrar: el barbero cobra lo suyo si el dueño lo permite (ya no depende del plan).
-- Igual a la versión anterior salvo el permiso del barbero.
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
    _is_barber_charge := private.can_charge_as_barber(_org, _v.served_by_staff_id);
  end if;

  if not (public.has_role(_org, array['owner', 'manager', 'reception']::public.member_role[]) or _is_barber_charge) then
    raise exception 'No tenés permiso para cobrar' using errcode = '42501';
  end if;
  if not public.org_can_write(_org) then
    raise exception 'Tu cuenta está en solo lectura' using errcode = '42501';
  end if;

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
  values (_org, _branch, _visit, _session, _client_request_id, 1)
  returning id into _sale;

  for _item in select * from jsonb_array_elements(_items) loop
    _qty := coalesce((_item ->> 'qty')::int, 1);
    _staff := coalesce((_item ->> 'staff_id')::uuid, _v.served_by_staff_id);
    if _staff is not null and not exists (select 1 from public.staff where id = _staff and org_id = _org) then
      raise exception 'Ese barbero no es de este negocio' using errcode = 'P0001';
    end if;
    -- El barbero cobra solo lo suyo.
    if _is_barber_charge and not public.has_role(_org, array['owner', 'manager', 'reception']::public.member_role[])
       and _staff is distinct from _v.served_by_staff_id then
      raise exception 'Solo podés cobrar lo que hiciste vos' using errcode = '42501';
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

-- ---------------------------------------------------------------------------
-- Terminar y cobrar en un paso (el barbero desde su celular, o el mostrador).
-- _items en formato de finish_visit: [{"service_id": uuid} | {"product_id": uuid, "qty": n}]
-- ---------------------------------------------------------------------------
create function public.finish_and_charge(_visit uuid, _items jsonb, _payments jsonb, _client_request_id uuid)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  _v public.visits;
  _existing public.sales;
  _sale_items jsonb;
begin
  select * into _v from public.visits where id = _visit;
  if not found then
    raise exception 'Ese turno no existe' using errcode = 'P0002';
  end if;
  -- Reintento del mismo cobro (doble toque, se cortó internet): devuelve la venta ya hecha.
  select * into _existing from public.sales where org_id = _v.org_id and client_request_id = _client_request_id;
  if found then
    return jsonb_build_object('sale_id', _existing.id, 'total_gs', _existing.total_gs, 'change_gs', 0, 'repeated', true);
  end if;
  -- Permiso de cobro antes de terminar (si no puede cobrar, que no quede terminado a medias).
  if not (public.has_role(_v.org_id, array['owner', 'manager', 'reception']::public.member_role[])
          or private.can_charge_as_barber(_v.org_id, _v.served_by_staff_id)) then
    raise exception 'No tenés permiso para cobrar' using errcode = '42501';
  end if;

  perform public.finish_visit(_visit, _items);
  select jsonb_agg(jsonb_build_object(
           'type', case when i.service_id is not null then 'service' else 'product' end,
           'id', coalesce(i.service_id, i.product_id), 'qty', i.qty, 'staff_id', i.staff_id))
  into _sale_items
  from public.visit_items i where i.visit_id = _visit;

  return public.complete_sale(_v.branch_id, _client_request_id, _sale_items, _payments, _visit);
end;
$$;

-- ---------------------------------------------------------------------------
-- Registrar una atención ya hecha y cobrarla (local vacío): turno "sin espera" + venta, todo junto.
-- _items en formato de complete_sale: [{"type": "service"|"product", "id": uuid, "qty": n}]
-- ---------------------------------------------------------------------------
create function public.register_service(
  _branch uuid,
  _client_request_id uuid,
  _staff uuid,
  _items jsonb,
  _payments jsonb,
  _customer_name text default null,
  _customer_phone text default null,
  _customer uuid default null
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  _org uuid;
  _existing public.sales;
  _v public.visits;
  _item jsonb;
  _visit_items jsonb := '[]'::jsonb;
begin
  select org_id into _org from public.branches where id = _branch;
  if _org is null or not public.can_access_branch(_branch) then
    raise exception 'No tenés acceso a esta sucursal' using errcode = '42501';
  end if;
  select * into _existing from public.sales where org_id = _org and client_request_id = _client_request_id;
  if found then
    return jsonb_build_object('sale_id', _existing.id, 'total_gs', _existing.total_gs, 'change_gs', 0, 'repeated', true,
                              'visit_id', _existing.visit_id);
  end if;

  if _staff is null or not exists (select 1 from public.staff where id = _staff and branch_id = _branch and active) then
    raise exception 'Elegí quién hizo el servicio' using errcode = 'P0001';
  end if;
  if not (public.has_role(_org, array['owner', 'manager', 'reception']::public.member_role[])
          or private.can_charge_as_barber(_org, _staff)) then
    raise exception 'No tenés permiso para cobrar' using errcode = '42501';
  end if;
  if not public.org_can_write(_org) then
    raise exception 'Tu cuenta está en solo lectura' using errcode = '42501';
  end if;
  -- Caja antes de crear el turno: si está cerrada, no queda un turno suelto.
  if not exists (select 1 from public.cash_sessions where branch_id = _branch and status = 'open') then
    raise exception 'Abrí la caja para poder cobrar' using errcode = 'P0001', hint = 'cash_closed';
  end if;
  if jsonb_typeof(_items) <> 'array' or jsonb_array_length(_items) = 0 then
    raise exception 'Agregá al menos un servicio o producto' using errcode = 'P0001';
  end if;

  for _item in select * from jsonb_array_elements(_items) loop
    _visit_items := _visit_items || jsonb_build_array(
      case when _item ->> 'type' = 'service' then jsonb_build_object('service_id', _item ->> 'id')
           else jsonb_build_object('product_id', _item ->> 'id', 'qty', coalesce((_item ->> 'qty')::int, 1)) end);
  end loop;

  _v := private.insert_visit(_org, _branch, coalesce(nullif(trim(coalesce(_customer_name, '')), ''), 'Cliente'),
                             _customer_phone, null, null, _customer, 'walk_in', _staff, 'in_service');
  perform public.finish_visit(_v.id, _visit_items);
  return public.complete_sale(_branch, _client_request_id,
           (select jsonb_agg(x - 'staff_id' || jsonb_build_object('staff_id', _staff)) from jsonb_array_elements(_items) x),
           _payments, _v.id)
         || jsonb_build_object('visit_id', _v.id, 'ticket_no', _v.ticket_no);
end;
$$;

-- ---------------------------------------------------------------------------
-- Permisos de ejecución
-- ---------------------------------------------------------------------------
revoke all on function private.can_charge_as_barber(uuid, uuid), private.is_calling(public.visits),
  private.insert_visit(uuid, uuid, text, text, uuid, uuid, uuid, text, uuid, public.visit_status)
  from public, anon, authenticated;

do $$
declare f text;
begin
  foreach f in array array[
    'call_next(uuid, boolean)', 'start_walk_in(uuid, text, text, uuid, uuid)',
    'finish_and_charge(uuid, jsonb, jsonb, uuid)',
    'register_service(uuid, uuid, uuid, jsonb, jsonb, text, text, uuid)'
  ] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
