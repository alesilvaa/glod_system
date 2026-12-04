-- Clientes (etapa 3, 04/12/2026). Decisiones: el celular es la clave del cliente y no se repite
-- dentro de cada negocio (nunca entre negocios); quien no deja celular queda solo como turno; ven la
-- lista dueño, encargado y cajero (el barbero no ve celulares); todos los planes.

-- ---------------------------------------------------------------------------
-- Celular normalizado: "0981 111-222", "+595 981 111222" y "981111222" son el mismo número.
-- ---------------------------------------------------------------------------
create function private.normalize_phone(_raw text) returns text
language plpgsql immutable set search_path = '' as $$
declare
  _d text := nullif(regexp_replace(coalesce(_raw, ''), '[^0-9]', '', 'g'), '');
begin
  if _d is null then
    return null;
  end if;
  if _d like '00%' then
    _d := substr(_d, 3);                     -- 00595… (prefijo internacional)
  end if;
  if _d ~ '^0[1-9]' and length(_d) between 9 and 10 then
    _d := '595' || substr(_d, 2);            -- 0981 111 222 / 021 123 456
  elsif _d ~ '^9[0-9]{8}$' then
    _d := '595' || _d;                       -- 981 111 222
  end if;
  return _d;
end;
$$;

create type public.customer_source as enum ('counter', 'qr', 'manual');

create table public.customers (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 60),
  phone text check (phone ~ '^[0-9]{9,15}$'),
  notes text check (length(notes) <= 500),
  source public.customer_source not null default 'counter',
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- "Borrar datos del cliente": queda anónimo (sin nombre ni celular) para no romper ventas ni turnos.
  forgotten_at timestamptz,
  unique (id, org_id),
  check (forgotten_at is not null or phone is not null)
);
create unique index customers_org_phone_uq on public.customers (org_id, phone) where phone is not null;
create index customers_org_idx on public.customers (org_id, created_at desc);

alter table public.visits add column customer_id uuid,
  add constraint visits_customer_fk foreign key (customer_id, org_id) references public.customers (id, org_id);
create index visits_customer_idx on public.visits (customer_id, created_at desc) where customer_id is not null;

-- Lectura: quien atiende el mostrador (no el barbero). Escritura: solo por RPC.
alter table public.customers enable row level security;
create policy customers_select on public.customers for select to authenticated
  using (public.has_role(org_id, array['owner', 'manager', 'reception']::public.member_role[]));
revoke insert, update, delete on public.customers from anon, authenticated;

-- El celular de un turno tampoco lo lee el barbero (antes cualquiera con acceso a la sucursal podía).
-- Las columnas nuevas de visits hay que sumarlas a este grant.
revoke select on public.visits from authenticated;
do $$
begin
  execute format('grant select (%s) on public.visits to authenticated', (
    select string_agg(quote_ident(column_name), ', ' order by ordinal_position)
    from information_schema.columns
    where table_schema = 'public' and table_name = 'visits' and column_name <> 'customer_phone'));
end $$;

-- ---------------------------------------------------------------------------
-- Vincular un cliente por celular (lo crea si no existe). null si no hay celular válido.
-- Nunca cambia el nombre de un cliente que ya existe.
-- ---------------------------------------------------------------------------
create function private.link_customer(_org uuid, _name text, _phone text, _source public.customer_source) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  _p text := private.normalize_phone(_phone);
  _id uuid;
begin
  if _p is null or length(_p) not between 9 and 15 or length(trim(coalesce(_name, ''))) = 0 then
    return null;
  end if;
  insert into public.customers (org_id, name, phone, source)
  values (_org, left(trim(_name), 60), _p, _source)
  on conflict (org_id, phone) where phone is not null do update set updated_at = now()
  returning id into _id;
  return _id;
end;
$$;

-- Los turnos que ya tenían celular pasan a ser clientes (nombre del turno más reciente).
with v as (
  select org_id, private.normalize_phone(customer_phone) as phone, customer_name, source, created_at
  from public.visits where customer_phone is not null
), ok as (
  select * from v where length(phone) between 9 and 15
), firsts as (
  select distinct on (org_id, phone) org_id, phone, created_at, source from ok order by org_id, phone, created_at
), lasts as (
  select distinct on (org_id, phone) org_id, phone, customer_name from ok order by org_id, phone, created_at desc
)
insert into public.customers (org_id, name, phone, source, created_by, created_at, updated_at)
select f.org_id, left(trim(l.customer_name), 60), f.phone,
       case when f.source = 'qr' then 'qr' else 'counter' end::public.customer_source, null, f.created_at, f.created_at
from firsts f join lasts l using (org_id, phone);

update public.visits v
set customer_id = c.id, customer_phone = c.phone
from public.customers c
where v.customer_phone is not null and c.org_id = v.org_id and c.phone = private.normalize_phone(v.customer_phone);

-- ---------------------------------------------------------------------------
-- Dar número, QR y corregir turno: vinculan al cliente
-- ---------------------------------------------------------------------------
drop function public.create_visit(uuid, text, text, uuid, uuid);
create function public.create_visit(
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
  _date date := public.branch_service_date(_branch);
  _phone text := nullif(regexp_replace(coalesce(_customer_phone, ''), '[^0-9]', '', 'g'), '');
  _no int;
  _v public.visits;
  _c public.customers;
  _cid uuid;
  _name text := trim(coalesce(_customer_name, ''));
begin
  if not public.has_module(_org, 'queue') then
    raise exception 'La fila no está habilitada' using errcode = '42501';
  end if;
  -- Cliente elegido en la búsqueda: su nombre (si no se escribió otro) y su celular.
  if _customer is not null then
    select * into _c from public.customers where id = _customer and org_id = _org and forgotten_at is null;
    if not found then
      raise exception 'Ese cliente no existe' using errcode = 'P0001';
    end if;
    _cid := _c.id;
    _name := coalesce(nullif(_name, ''), _c.name);
    _phone := _c.phone;
  end if;
  if length(_name) = 0 then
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

  -- Con celular, queda como cliente (o se reconoce el que ya existe con ese número).
  if _cid is null then
    _cid := private.link_customer(_org, _name, _phone, 'counter');
  end if;
  if _cid is not null then
    _phone := (select phone from public.customers where id = _cid);
  end if;

  -- Numeración atómica por sucursal y día (sin duplicados con dos tablets a la vez).
  insert into public.queue_counters (org_id, branch_id, service_date, last_no)
  values (_org, _branch, _date, 1)
  on conflict (branch_id, service_date)
  do update set last_no = public.queue_counters.last_no + 1
  returning last_no into _no;

  insert into public.visits (org_id, branch_id, service_date, ticket_no, customer_name, customer_phone,
                             requested_staff_id, estimated_service_id, source, customer_id)
  values (_org, _branch, _date, _no, _name, _phone, _requested_staff, _service, 'counter', _cid)
  returning * into _v;

  perform private.audit(_org, 'visit.created', 'visits', _v.id, jsonb_build_object('ticket_no', _no));
  perform private.emit_event(_org, 'visit.created', jsonb_build_object('visit_id', _v.id, 'branch_id', _branch));
  return private.visit_json(_v);
end;
$$;

create or replace function public.public_create_visit(
  _slug text, _branch uuid, _customer_name text, _customer_phone text,
  _requested_staff uuid, _ip_key text, _device_key text
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  _org uuid;
  _date date;
  _phone text := nullif(regexp_replace(coalesce(_customer_phone, ''), '[^0-9]', '', 'g'), '');
  _max int;
  _no int;
  _v public.visits;
  _cid uuid;
begin
  select o.id into _org from public.organizations o join public.branches b on b.org_id = o.id
  where o.slug = lower(trim(_slug)) and b.id = _branch and b.active;
  if _org is null then
    raise exception 'Ese local no existe' using errcode = 'P0002';
  end if;
  if not (select qr_checkin_enabled from public.branches where id = _branch) then
    raise exception 'Este local no está dando números por QR. Pedí tu número en el mostrador.' using errcode = 'P0001', hint = 'qr_off';
  end if;
  if not (public.has_module(_org, 'public_queue') and public.org_can_write(_org)) then
    raise exception 'Este local no está dando números por QR ahora.' using errcode = 'P0001', hint = 'qr_off';
  end if;
  if length(trim(coalesce(_customer_name, ''))) = 0 then
    raise exception 'Ingresá tu nombre' using errcode = 'P0001';
  end if;
  if _phone is not null and length(_phone) not between 6 and 15 then
    raise exception 'El celular no es válido' using errcode = 'P0001';
  end if;
  if _requested_staff is not null and not exists (
    select 1 from public.staff where id = _requested_staff and branch_id = _branch and active
  ) then
    raise exception 'Ese barbero no atiende en este local' using errcode = 'P0001';
  end if;

  _date := public.branch_service_date(_branch);
  -- Con celular, se reconoce (o se crea) el cliente. No se le muestra nada al público: no se puede
  -- averiguar quién es cliente, y el nombre guardado no cambia por lo que se escriba acá.
  _cid := private.link_customer(_org, _customer_name, _phone, 'qr');
  if _cid is not null then
    _phone := (select phone from public.customers where id = _cid);
  end if;
  select max_active_tickets_per_phone into _max from public.org_settings where org_id = _org;

  -- Máximo de turnos activos por celular y por dispositivo.
  if _phone is not null and (select count(*) from public.visits where branch_id = _branch and service_date = _date
                             and (customer_phone = _phone or customer_id = _cid) and status in ('waiting', 'called')) >= _max then
    raise exception 'Ya tenés un número activo con ese celular' using errcode = 'P0001', hint = 'limit_phone';
  end if;
  -- En Paraguay muchos celulares comparten la misma IP (Tigo/Personal): el tope por IP es por local
  -- y holgado; el que frena el abuso es el del dispositivo. El tope global por IP frena a un bot
  -- que recorre varios locales.
  if not private.hit_rate_limit('dev:' || coalesce(_device_key, '?'), 5, interval '10 minutes')
     or not private.hit_rate_limit('ip:' || _branch || ':' || coalesce(_ip_key, '?'), 20, interval '10 minutes')
     or not private.hit_rate_limit('ip:' || coalesce(_ip_key, '?'), 60, interval '10 minutes') then
    raise exception 'Demasiados intentos. Esperá unos minutos o pedí tu número en el mostrador.' using errcode = 'P0001', hint = 'rate';
  end if;

  insert into public.queue_counters (org_id, branch_id, service_date, last_no)
  values (_org, _branch, _date, 1)
  on conflict (branch_id, service_date) do update set last_no = public.queue_counters.last_no + 1
  returning last_no into _no;

  insert into public.visits (org_id, branch_id, service_date, ticket_no, customer_name, customer_phone, requested_staff_id, source, created_by, customer_id)
  values (_org, _branch, _date, _no, trim(_customer_name), _phone, _requested_staff, 'qr', null, _cid)
  returning * into _v;

  perform private.audit(_org, 'visit.created_qr', 'visits', _v.id, jsonb_build_object('ticket_no', _no));
  perform private.emit_event(_org, 'visit.created', jsonb_build_object('visit_id', _v.id, 'branch_id', _branch, 'source', 'qr'));
  return jsonb_build_object('public_token', _v.public_token, 'ticket_no', _no);
end;
$$;

create or replace function public.update_visit(_visit uuid, _customer_name text, _customer_phone text,
                                    _requested_staff uuid, _service uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  _v public.visits := private.lock_visit(_visit);
  _org uuid := private.assert_queue_access(_v.branch_id);
  _phone text := nullif(regexp_replace(coalesce(_customer_phone, ''), '[^0-9]', '', 'g'), '');
  _cid uuid;
  _before jsonb := jsonb_build_object('name', _v.customer_name, 'requested_staff_id', _v.requested_staff_id, 'service_id', _v.estimated_service_id);
begin
  if _v.status not in ('waiting', 'called', 'in_service') then
    raise exception 'Ese turno ya terminó: no se puede corregir' using errcode = 'P0001';
  end if;
  if length(trim(coalesce(_customer_name, ''))) = 0 then
    raise exception 'Ingresá el nombre del cliente' using errcode = 'P0001';
  end if;
  if _phone is not null and length(_phone) not between 6 and 15 then
    raise exception 'El celular no es válido' using errcode = 'P0001';
  end if;
  if _v.status <> 'waiting' and (_requested_staff is distinct from _v.requested_staff_id or _service is distinct from _v.estimated_service_id) then
    raise exception 'El barbero y el servicio solo se cambian mientras espera' using errcode = 'P0001';
  end if;
  if _requested_staff is not null and not exists (
    select 1 from public.staff where id = _requested_staff and branch_id = _v.branch_id and active
  ) then
    raise exception 'Ese barbero no atiende en esta sucursal' using errcode = 'P0001';
  end if;
  if _service is not null and not exists (select 1 from public.services where id = _service and org_id = _org and active) then
    raise exception 'Ese servicio no está disponible' using errcode = 'P0001';
  end if;

  -- Si cambió el celular, se vuelve a vincular el cliente (o se desvincula si se borró).
  _cid := case when _phone is not distinct from _v.customer_phone then _v.customer_id
               else private.link_customer(_org, _customer_name, _phone, 'counter') end;
  if _cid is not null then
    _phone := (select phone from public.customers where id = _cid);
  end if;
  update public.visits
  set customer_name = trim(_customer_name), customer_phone = _phone, customer_id = _cid,
      requested_staff_id = _requested_staff, estimated_service_id = _service
  where id = _visit returning * into _v;
  perform private.audit(_org, 'visit.updated', 'visits', _visit,
    jsonb_build_object('before', _before, 'after', jsonb_build_object('name', _v.customer_name,
      'requested_staff_id', _v.requested_staff_id, 'service_id', _v.estimated_service_id)));
  return private.visit_json(_v);
end;
$$;

-- Celular de un turno (para corregirlo desde el mostrador). El barbero no.
create function public.get_visit_contact(_visit uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  _v public.visits;
begin
  select * into _v from public.visits where id = _visit;
  if not found or not public.can_access_branch(_v.branch_id)
     or not public.has_role(_v.org_id, array['owner', 'manager', 'reception']::public.member_role[]) then
    raise exception 'No tenés permiso para ver esto' using errcode = '42501';
  end if;
  return jsonb_build_object('customer_phone', _v.customer_phone, 'customer_id', _v.customer_id);
end;
$$;

-- ---------------------------------------------------------------------------
-- Consultas y cambios de clientes (dueño, encargado y cajero)
-- ---------------------------------------------------------------------------
create function private.assert_customer_access(_org uuid) returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.has_role(_org, array['owner', 'manager', 'reception']::public.member_role[]) then
    raise exception 'No tenés permiso para ver los clientes' using errcode = '42501';
  end if;
end;
$$;

-- "José" encuentra "jose" (sin la extensión unaccent).
create function private.fold(_t text) returns text
language sql immutable set search_path = '' as $$
  select translate(lower(coalesce(_t, '')), 'áéíóúüñàèìòù', 'aeiouunaeiou');
$$;

-- Visitas (sin las que se fueron o no vinieron), última visita, total gastado y barbero habitual.
create function private.customer_stats(_customer uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'visits', (select count(*) from public.visits where customer_id = _customer and status not in ('cancelled', 'no_show')),
    'last_visit_at', (select max(created_at) from public.visits where customer_id = _customer and status not in ('cancelled', 'no_show')),
    'spent_gs', (select coalesce(sum(s.total_gs), 0) from public.sales s join public.visits v on v.id = s.visit_id
                 where v.customer_id = _customer and s.status = 'completed'),
    'usual_staff', (select st.display_name from public.visits v join public.staff st on st.id = v.served_by_staff_id
                    where v.customer_id = _customer and v.status = 'done'
                    group by st.id, st.display_name order by count(*) desc, max(v.created_at) desc limit 1));
$$;

-- Para "Dar número": por nombre o por celular (con o sin 0 adelante), los más recientes primero.
create function public.search_customers(_org uuid, _q text, _limit int default 6) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  _digits text := regexp_replace(coalesce(_q, ''), '[^0-9]', '', 'g');
  _text text := private.fold(trim(coalesce(_q, '')));
begin
  perform private.assert_customer_access(_org);
  if length(_text) < 2 then
    return '[]'::jsonb;
  end if;
  _digits := regexp_replace(_digits, '^(00595|595|0)', '');
  return coalesce((
    select jsonb_agg(x.j order by x.last desc nulls last, x.name)
    from (
      select c.name, (private.customer_stats(c.id) ->> 'last_visit_at')::timestamptz as last,
             jsonb_build_object('id', c.id, 'name', c.name, 'phone', c.phone) || private.customer_stats(c.id) as j
      from public.customers c
      where c.org_id = _org and c.forgotten_at is null
        and ((length(_digits) >= 3 and c.phone like '%' || _digits || '%') or private.fold(c.name) like '%' || _text || '%')
      order by c.updated_at desc
      limit least(greatest(coalesce(_limit, 6), 1), 20)
    ) x
  ), '[]'::jsonb);
end;
$$;

create function public.list_customers(_org uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.assert_customer_access(_org);
  return coalesce((
    select jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name, 'phone', c.phone, 'notes', c.notes,
      'source', c.source, 'created_at', c.created_at) || private.customer_stats(c.id) order by c.created_at desc)
    from (select * from public.customers where org_id = _org and forgotten_at is null order by created_at desc limit 5000) c
  ), '[]'::jsonb);
end;
$$;

-- Ficha: datos, números y las últimas 50 visitas (en todas las sucursales del negocio).
create function public.get_customer(_customer uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  _c public.customers;
begin
  select * into _c from public.customers where id = _customer and forgotten_at is null;
  if not found then
    raise exception 'Ese cliente no existe' using errcode = 'P0002';
  end if;
  perform private.assert_customer_access(_c.org_id);
  return jsonb_build_object('id', _c.id, 'name', _c.name, 'phone', _c.phone, 'notes', _c.notes, 'source', _c.source,
    'created_at', _c.created_at) || private.customer_stats(_c.id) || jsonb_build_object('history', coalesce((
      select jsonb_agg(jsonb_build_object('id', v.id, 'created_at', v.created_at, 'branch', b.name, 'ticket_no', v.ticket_no,
        'status', v.status, 'served_by', st.display_name,
        'items', coalesce((select jsonb_agg(i.name_snapshot order by i.name_snapshot) from public.sales s join public.sale_items i on i.sale_id = s.id
                           where s.visit_id = v.id and s.status = 'completed'), '[]'::jsonb),
        'total_gs', (select s.total_gs from public.sales s where s.visit_id = v.id and s.status = 'completed' limit 1))
        order by v.created_at desc)
      from (select * from public.visits where customer_id = _c.id order by created_at desc limit 50) v
      join public.branches b on b.id = v.branch_id
      left join public.staff st on st.id = v.served_by_staff_id
    ), '[]'::jsonb));
end;
$$;

-- Crear o editar. Mismo celular que otro cliente: error con su nombre (hint duplicate:<id>).
create function public.save_customer(_org uuid, _customer uuid default null, _name text default null,
                                      _phone text default null, _notes text default null) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  _p text := private.normalize_phone(_phone);
  _other public.customers;
  _id uuid;
begin
  perform private.assert_customer_access(_org);
  if not public.org_can_write(_org) then
    raise exception 'Tu cuenta está en solo lectura' using errcode = '42501';
  end if;
  if length(trim(coalesce(_name, ''))) not between 1 and 60 then
    raise exception 'Ingresá el nombre (hasta 60 letras)' using errcode = 'P0001';
  end if;
  if _p is null or length(_p) not between 9 and 15 then
    raise exception 'Ingresá un celular válido (ej. 0981 123 456)' using errcode = 'P0001';
  end if;
  if length(coalesce(_notes, '')) > 500 then
    raise exception 'Las notas pueden tener hasta 500 letras' using errcode = 'P0001';
  end if;
  select * into _other from public.customers where org_id = _org and phone = _p and id is distinct from _customer;
  if found then
    raise exception 'Ese celular ya es de %', _other.name using errcode = 'P0001', hint = 'duplicate:' || _other.id;
  end if;
  if _customer is null then
    insert into public.customers (org_id, name, phone, notes, source)
    values (_org, trim(_name), _p, nullif(trim(_notes), ''), 'manual') returning id into _id;
    perform private.audit(_org, 'customer.created', 'customers', _id);
  else
    update public.customers set name = trim(_name), phone = _p, notes = nullif(trim(_notes), ''), updated_at = now()
    where id = _customer and org_id = _org and forgotten_at is null returning id into _id;
    if _id is null then
      raise exception 'Ese cliente no existe' using errcode = 'P0002';
    end if;
    perform private.audit(_org, 'customer.updated', 'customers', _id);
  end if;
  return _id;
end;
$$;

-- Borrar los datos de un cliente (dueño o encargado): queda anónimo en sus turnos; las ventas no cambian.
create function public.forget_customer(_customer uuid, _reason text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  _c public.customers;
begin
  select * into _c from public.customers where id = _customer and forgotten_at is null for update;
  if not found or not public.has_role(_c.org_id, array['owner', 'manager']::public.member_role[]) then
    raise exception 'Solo el dueño o el encargado borran datos de clientes' using errcode = '42501';
  end if;
  if length(trim(coalesce(_reason, ''))) < 3 then
    raise exception 'Escribí el motivo' using errcode = 'P0001';
  end if;
  update public.customers set name = 'Cliente borrado', phone = null, notes = null, forgotten_at = now(), updated_at = now()
  where id = _customer;
  update public.visits set customer_name = 'Cliente borrado', customer_phone = null where customer_id = _customer;
  -- Sin datos personales en la auditoría: solo el motivo.
  perform private.audit(_c.org_id, 'customer.forgotten', 'customers', _customer, jsonb_build_object('reason', left(trim(_reason), 200)));
end;
$$;

do $$
declare f text;
begin
  foreach f in array array[
    'create_visit(uuid, text, text, uuid, uuid, uuid)', 'get_visit_contact(uuid)', 'search_customers(uuid, text, int)',
    'list_customers(uuid)', 'get_customer(uuid)', 'save_customer(uuid, uuid, text, text, text)', 'forget_customer(uuid, text)'
  ] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
revoke all on function private.normalize_phone(text), private.link_customer(uuid, text, text, public.customer_source),
  private.assert_customer_access(uuid), private.fold(text), private.customer_stats(uuid) from public, anon, authenticated;
