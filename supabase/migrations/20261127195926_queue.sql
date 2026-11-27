-- Rebanada 3 · Fila walk-in: numeración diaria, visitas, servicios realizados y RPC transaccionales.
-- Estados y transiciones: docs/architecture.md §4. Las tablas solo se escriben por RPC.

create type public.visit_status as enum
  ('waiting', 'called', 'in_service', 'pending_payment', 'done', 'cancelled', 'no_show');
create type public.visit_source as enum ('counter', 'qr', 'appointment');

-- Claves compuestas para que las referencias no crucen negocios.
alter table public.staff add constraint staff_id_org_uq unique (id, org_id);
alter table public.services add constraint services_id_org_uq unique (id, org_id);

-- ---------------------------------------------------------------------------
-- Tablas
-- ---------------------------------------------------------------------------
create table public.queue_counters (
  org_id uuid not null references public.organizations (id) on delete cascade,
  branch_id uuid not null,
  service_date date not null,
  last_no int not null,
  primary key (branch_id, service_date),
  foreign key (branch_id, org_id) references public.branches (id, org_id)
);

create table public.visits (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id) on delete cascade,
  branch_id uuid not null,
  service_date date not null,
  ticket_no int not null check (ticket_no > 0),
  customer_name text not null check (length(trim(customer_name)) between 1 and 40),
  customer_phone text check (customer_phone ~ '^[0-9]{6,15}$'),
  requested_staff_id uuid,
  served_by_staff_id uuid,
  estimated_service_id uuid,
  status public.visit_status not null default 'waiting',
  source public.visit_source not null default 'counter',
  -- Token del seguimiento público (/fila/[token]): aleatorio y no adivinable.
  public_token text not null unique default encode(extensions.gen_random_bytes(24), 'hex'),
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  called_at timestamptz,
  started_at timestamptz,
  finished_at timestamptz,
  cancelled_at timestamptz,
  unique (branch_id, service_date, ticket_no),
  unique (id, org_id),
  foreign key (branch_id, org_id) references public.branches (id, org_id),
  foreign key (requested_staff_id, org_id) references public.staff (id, org_id),
  foreign key (served_by_staff_id, org_id) references public.staff (id, org_id),
  foreign key (estimated_service_id, org_id) references public.services (id, org_id)
);
create index visits_branch_day_idx on public.visits (branch_id, service_date, status, ticket_no);
create index visits_org_id_idx on public.visits (org_id);
create index visits_served_by_idx on public.visits (served_by_staff_id) where status in ('called', 'in_service');

create table public.visit_items (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id) on delete cascade,
  visit_id uuid not null,
  service_id uuid,
  product_id uuid,
  staff_id uuid not null,
  qty int not null default 1 check (qty between 1 and 99),
  created_at timestamptz not null default now(),
  check ((service_id is null) <> (product_id is null)),
  foreign key (visit_id, org_id) references public.visits (id, org_id) on delete cascade,
  foreign key (service_id, org_id) references public.services (id, org_id),
  foreign key (product_id, org_id) references public.products (id, org_id),
  foreign key (staff_id, org_id) references public.staff (id, org_id)
);
create index visit_items_visit_idx on public.visit_items (visit_id);
create index visit_items_org_id_idx on public.visit_items (org_id);

-- ---------------------------------------------------------------------------
-- RLS: lectura por sucursal accesible; escritura solo por RPC
-- ---------------------------------------------------------------------------
alter table public.queue_counters enable row level security; -- sin políticas
alter table public.visits enable row level security;
alter table public.visit_items enable row level security;

create policy visits_select on public.visits
  for select to authenticated using (public.can_access_branch(branch_id));
create policy visit_items_select on public.visit_items
  for select to authenticated using (
    exists (select 1 from public.visits v where v.id = visit_id and public.can_access_branch(v.branch_id))
  );

revoke all on public.queue_counters from anon, authenticated;
revoke insert, update, delete on public.visits, public.visit_items from anon, authenticated;

-- ---------------------------------------------------------------------------
-- Helpers internos
-- ---------------------------------------------------------------------------

-- Día de servicio de la sucursal, en la zona horaria del negocio.
create function public.branch_service_date(_branch uuid) returns date
language sql stable security definer set search_path = '' as $$
  select (now() at time zone o.timezone)::date
  from public.branches b join public.organizations o on o.id = b.org_id
  where b.id = _branch;
$$;

-- ¿El usuario actual es el barbero _staff?
create function private.is_self_staff(_staff uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.staff where id = _staff and user_id = (select auth.uid()));
$$;

-- Permiso para operar la fila de una sucursal: recepción y arriba, con acceso a la sucursal,
-- cuenta habilitada para escribir. (El barbero opera solo lo suyo: se chequea en cada RPC.)
create function private.assert_queue_access(_branch uuid, _barber_staff uuid default null)
returns uuid language plpgsql stable security definer set search_path = '' as $$
declare
  _org uuid;
begin
  select org_id into _org from public.branches where id = _branch;
  if _org is null or not public.can_access_branch(_branch) then
    raise exception 'No tenés acceso a esta sucursal' using errcode = '42501';
  end if;
  if not (public.has_role(_org, array['owner', 'manager', 'reception']::public.member_role[])
          or (_barber_staff is not null and private.is_self_staff(_barber_staff))) then
    raise exception 'No tenés permiso para esta acción' using errcode = '42501';
  end if;
  if not public.org_can_write(_org) then
    raise exception 'Tu cuenta está en solo lectura' using errcode = '42501';
  end if;
  return _org;
end;
$$;

-- Bloquea la visita y devuelve la fila; error si no existe.
create function private.lock_visit(_visit uuid) returns public.visits
language plpgsql security definer set search_path = '' as $$
declare
  _v public.visits;
begin
  select * into _v from public.visits where id = _visit for update;
  if not found then
    raise exception 'Ese turno no existe' using errcode = 'P0002';
  end if;
  return _v;
end;
$$;

create function private.visit_json(_v public.visits) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'id', _v.id, 'ticket_no', _v.ticket_no, 'customer_name', _v.customer_name, 'status', _v.status,
    'requested_staff_id', _v.requested_staff_id, 'served_by_staff_id', _v.served_by_staff_id,
    'public_token', _v.public_token, 'created_at', _v.created_at
  );
$$;

-- ---------------------------------------------------------------------------
-- RPC: dar número (create_visit)
-- ---------------------------------------------------------------------------
create function public.create_visit(
  _branch uuid,
  _customer_name text,
  _customer_phone text default null,
  _requested_staff uuid default null,
  _service uuid default null
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  _org uuid := private.assert_queue_access(_branch);
  _date date := public.branch_service_date(_branch);
  _phone text := nullif(regexp_replace(coalesce(_customer_phone, ''), '[^0-9]', '', 'g'), '');
  _no int;
  _v public.visits;
begin
  if not public.has_module(_org, 'queue') then
    raise exception 'La fila no está habilitada' using errcode = '42501';
  end if;
  if length(trim(coalesce(_customer_name, ''))) = 0 then
    raise exception 'Ingresá el nombre del cliente' using errcode = 'P0001';
  end if;
  if _phone is not null and length(_phone) not between 6 and 15 then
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

  -- Numeración atómica por sucursal y día (sin duplicados con dos tablets a la vez).
  insert into public.queue_counters (org_id, branch_id, service_date, last_no)
  values (_org, _branch, _date, 1)
  on conflict (branch_id, service_date)
  do update set last_no = public.queue_counters.last_no + 1
  returning last_no into _no;

  insert into public.visits (org_id, branch_id, service_date, ticket_no, customer_name, customer_phone,
                             requested_staff_id, estimated_service_id, source)
  values (_org, _branch, _date, _no, trim(_customer_name), _phone, _requested_staff, _service, 'counter')
  returning * into _v;

  perform private.audit(_org, 'visit.created', 'visits', _v.id, jsonb_build_object('ticket_no', _no));
  perform private.emit_event(_org, 'visit.created', jsonb_build_object('visit_id', _v.id, 'branch_id', _branch));
  return private.visit_json(_v);
end;
$$;

-- ---------------------------------------------------------------------------
-- RPC: llamar al siguiente (FIFO entre los que pidieron a este barbero y los "cualquiera")
-- ---------------------------------------------------------------------------
create function public.call_next(_staff uuid) returns jsonb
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

  -- Bloquea al barbero para que dos toques no llamen a dos clientes.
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

  update public.visits set status = 'called', served_by_staff_id = _staff, called_at = now()
  where id = _v.id returning * into _v;
  update public.staff set status = 'busy' where id = _staff;

  perform private.audit(_org, 'visit.called', 'visits', _v.id, jsonb_build_object('staff_id', _staff));
  perform private.emit_event(_org, 'visit.called',
    jsonb_build_object('visit_id', _v.id, 'branch_id', _branch, 'staff_id', _staff, 'ticket_no', _v.ticket_no));
  return private.visit_json(_v);
end;
$$;

-- ---------------------------------------------------------------------------
-- RPC: empezar, terminar, no vino, volver a la fila, se retiró (y deshacer)
-- ---------------------------------------------------------------------------
create function public.start_visit(_visit uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  _v public.visits := private.lock_visit(_visit);
  _org uuid := private.assert_queue_access(_v.branch_id, _v.served_by_staff_id);
begin
  if _v.status <> 'called' then
    raise exception 'Ese turno no está llamado' using errcode = 'P0001';
  end if;
  update public.visits set status = 'in_service', started_at = now() where id = _visit returning * into _v;
  perform private.audit(_org, 'visit.started', 'visits', _visit);
  return private.visit_json(_v);
end;
$$;

-- _items: [{"service_id": uuid} | {"product_id": uuid, "qty": n}]
create function public.finish_visit(_visit uuid, _items jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  _v public.visits := private.lock_visit(_visit);
  _org uuid := private.assert_queue_access(_v.branch_id, _v.served_by_staff_id);
  _item jsonb;
begin
  if _v.status <> 'in_service' then
    raise exception 'Ese turno no está en atención' using errcode = 'P0001';
  end if;
  if jsonb_typeof(_items) <> 'array' or jsonb_array_length(_items) = 0 then
    raise exception 'Cargá al menos un servicio' using errcode = 'P0001';
  end if;

  delete from public.visit_items where visit_id = _visit;
  for _item in select * from jsonb_array_elements(_items) loop
    if _item ? 'service_id' and not exists (
      select 1 from public.services where id = (_item ->> 'service_id')::uuid and org_id = _org and active
    ) then
      raise exception 'Hay un servicio que no está disponible' using errcode = 'P0001';
    end if;
    if _item ? 'product_id' and not exists (
      select 1 from public.products where id = (_item ->> 'product_id')::uuid and org_id = _org and active
    ) then
      raise exception 'Hay un producto que no está disponible' using errcode = 'P0001';
    end if;
    insert into public.visit_items (org_id, visit_id, service_id, product_id, staff_id, qty)
    values (_org, _visit, (_item ->> 'service_id')::uuid, (_item ->> 'product_id')::uuid,
            _v.served_by_staff_id, coalesce((_item ->> 'qty')::int, 1));
  end loop;

  update public.visits set status = 'pending_payment', finished_at = now() where id = _visit returning * into _v;
  update public.staff set status = 'available' where id = _v.served_by_staff_id and status = 'busy';
  perform private.audit(_org, 'visit.finished', 'visits', _visit, jsonb_build_object('items', jsonb_array_length(_items)));
  return private.visit_json(_v);
end;
$$;

create function public.mark_no_show(_visit uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  _v public.visits := private.lock_visit(_visit);
  _org uuid := private.assert_queue_access(_v.branch_id, _v.served_by_staff_id);
begin
  if _v.status <> 'called' then
    raise exception 'Solo un turno llamado puede marcarse como que no vino' using errcode = 'P0001';
  end if;
  update public.visits set status = 'no_show', cancelled_at = now() where id = _visit returning * into _v;
  update public.staff set status = 'available' where id = _v.served_by_staff_id and status = 'busy';
  perform private.audit(_org, 'visit.no_show', 'visits', _visit);
  return private.visit_json(_v);
end;
$$;

-- Llamado que todavía no aparece: vuelve a esperar con su mismo número (no pierde el lugar).
create function public.requeue_visit(_visit uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  _v public.visits := private.lock_visit(_visit);
  _org uuid := private.assert_queue_access(_v.branch_id, _v.served_by_staff_id);
  _staff uuid := _v.served_by_staff_id;
begin
  if _v.status <> 'called' then
    raise exception 'Solo un turno llamado puede volver a la fila' using errcode = 'P0001';
  end if;
  update public.visits set status = 'waiting', served_by_staff_id = null, called_at = null
  where id = _visit returning * into _v;
  update public.staff set status = 'available' where id = _staff and status = 'busy';
  perform private.audit(_org, 'visit.requeued', 'visits', _visit);
  return private.visit_json(_v);
end;
$$;

-- "Se retiró": solo recepción y arriba (el cliente cancela por su token en la Rebanada 7).
create function public.cancel_visit(_visit uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  _v public.visits := private.lock_visit(_visit);
  _org uuid := private.assert_queue_access(_v.branch_id);
begin
  if _v.status not in ('waiting', 'called') then
    raise exception 'Ese turno ya no se puede cancelar' using errcode = 'P0001';
  end if;
  update public.visits set status = 'cancelled', cancelled_at = now() where id = _visit returning * into _v;
  update public.staff set status = 'available' where id = _v.served_by_staff_id and status = 'busy';
  perform private.audit(_org, 'visit.cancelled', 'visits', _visit);
  perform private.emit_event(_org, 'visit.cancelled', jsonb_build_object('visit_id', _visit, 'branch_id', _v.branch_id));
  return private.visit_json(_v);
end;
$$;

-- Deshacer "Se retiró" (hasta 10 minutos después): vuelve a esperar con su número.
create function public.undo_cancel_visit(_visit uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  _v public.visits := private.lock_visit(_visit);
  _org uuid := private.assert_queue_access(_v.branch_id);
begin
  if _v.status <> 'cancelled' or _v.cancelled_at < now() - interval '10 minutes'
     or _v.service_date <> public.branch_service_date(_v.branch_id) then
    raise exception 'Ya no se puede deshacer' using errcode = 'P0001';
  end if;
  update public.visits set status = 'waiting', served_by_staff_id = null, called_at = null, cancelled_at = null
  where id = _visit returning * into _v;
  perform private.audit(_org, 'visit.cancel_undone', 'visits', _visit);
  return private.visit_json(_v);
end;
$$;

-- Disponible / descanso / fuera de turno. "Atendiendo" lo pone el sistema.
create function public.set_staff_status(_staff uuid, _status public.staff_status) returns void
language plpgsql security definer set search_path = '' as $$
declare
  _branch uuid;
begin
  select branch_id into _branch from public.staff where id = _staff;
  if _branch is null then
    raise exception 'Ese barbero no existe' using errcode = 'P0002';
  end if;
  perform private.assert_queue_access(_branch, _staff);
  if _status = 'busy' then
    raise exception 'Ese estado lo pone la fila' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.visits where served_by_staff_id = _staff and status in ('called', 'in_service')) then
    raise exception 'Terminá el turno actual primero' using errcode = 'P0001';
  end if;
  update public.staff set status = _status where id = _staff;
end;
$$;

-- ---------------------------------------------------------------------------
-- Lectura: estado de la fila de hoy (security invoker: RLS aplica)
-- ---------------------------------------------------------------------------
create function public.get_queue(_branch uuid) returns jsonb
language sql stable security invoker set search_path = '' as $$
  with day as (select public.branch_service_date(_branch) as d)
  select jsonb_build_object(
    'service_date', (select d from day),
    'now', now(),
    'visits', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', v.id, 'ticket_no', v.ticket_no, 'customer_name', v.customer_name,
        'status', v.status, 'requested_staff_id', v.requested_staff_id,
        'served_by_staff_id', v.served_by_staff_id, 'estimated_service_id', v.estimated_service_id,
        'created_at', v.created_at, 'called_at', v.called_at, 'started_at', v.started_at,
        'finished_at', v.finished_at, 'cancelled_at', v.cancelled_at,
        'items', coalesce((
          select jsonb_agg(jsonb_build_object('service_id', i.service_id, 'product_id', i.product_id, 'qty', i.qty))
          from public.visit_items i where i.visit_id = v.id
        ), '[]'::jsonb)
      ) order by v.ticket_no)
      from public.visits v
      where v.branch_id = _branch and v.service_date = (select d from day)
    ), '[]'::jsonb),
    'staff', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', s.id, 'display_name', s.display_name, 'chair_label', s.chair_label,
        'status', s.status, 'photo_url', s.photo_url, 'user_id', s.user_id
      ) order by s.chair_label nulls last, s.display_name)
      from public.staff s where s.branch_id = _branch and s.active
    ), '[]'::jsonb)
  )
  where public.can_access_branch(_branch);
$$;

-- Permisos de ejecución
do $$
declare f text;
begin
  foreach f in array array[
    'create_visit(uuid, text, text, uuid, uuid)', 'call_next(uuid)', 'start_visit(uuid)',
    'finish_visit(uuid, jsonb)', 'mark_no_show(uuid)', 'requeue_visit(uuid)', 'cancel_visit(uuid)',
    'undo_cancel_visit(uuid)', 'set_staff_status(uuid, public.staff_status)', 'get_queue(uuid)',
    'branch_service_date(uuid)'
  ] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
revoke all on function private.is_self_staff(uuid), private.assert_queue_access(uuid, uuid),
  private.lock_visit(uuid), private.visit_json(public.visits) from public, anon, authenticated;
