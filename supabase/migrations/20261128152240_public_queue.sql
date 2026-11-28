-- Rebanada 7 · Páginas públicas: sacar número por QR, seguimiento del turno y TV de sala de espera.
-- Regla 8: las páginas públicas NO leen tablas. Solo estas funciones por slug/token, con payload mínimo:
-- nombre de pila + inicial, nunca teléfonos.

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------

-- "julio benítez" → "Julio B."
create function private.public_name(_name text) returns text
language sql immutable set search_path = '' as $$
  select initcap(split_part(trim(_name), ' ', 1))
    || coalesce(' ' || upper(left(nullif(split_part(regexp_replace(trim(_name), '\s+', ' ', 'g'), ' ', 2), ''), 1)) || '.', '');
$$;

-- Duración estimada de un turno (servicio estimado o 30 min).
create function private.visit_minutes(_service uuid) returns int
language sql stable security definer set search_path = '' as $$
  select coalesce((select duration_min from public.services where id = _service), 30);
$$;

-- Espera estimada en minutos (misma regla que src/modules/core/queue/estimate.ts).
create function private.estimate_wait(_branch uuid, _ticket int, _requested uuid) returns int
language plpgsql stable security definer set search_path = '' as $$
declare
  _date date := public.branch_service_date(_branch);
  _barbers int;
  _avg_remaining numeric;
  _mine numeric;
  _any numeric;
  _specific numeric;
  _rem_requested numeric;
begin
  select greatest(1, count(*)) into _barbers from public.staff
  where branch_id = _branch and active and status in ('available', 'busy');

  -- Lo que le falta a cada barbero trabajando para liberarse.
  with rem as (
    select s.id,
      coalesce((select case v.status
                  when 'called' then private.visit_minutes(v.estimated_service_id)
                  else greatest(0, private.visit_minutes(v.estimated_service_id) - extract(epoch from now() - v.started_at) / 60)
                end
                from public.visits v
                where v.served_by_staff_id = s.id and v.status in ('called', 'in_service') limit 1), 0) as m
    from public.staff s where s.branch_id = _branch and s.active and s.status in ('available', 'busy')
  )
  select coalesce(avg(m), 0), coalesce(max(m) filter (where id = _requested), 0) into _avg_remaining, _rem_requested from rem;

  select coalesce(sum(private.visit_minutes(estimated_service_id)) filter (where requested_staff_id is null), 0),
         coalesce(sum(private.visit_minutes(estimated_service_id)) filter (where requested_staff_id is not null), 0),
         coalesce(sum(private.visit_minutes(estimated_service_id)) filter (where requested_staff_id = _requested), 0)
  into _any, _specific, _mine
  from public.visits
  where branch_id = _branch and service_date = _date and status = 'waiting' and ticket_no < _ticket;

  if _requested is not null and exists (
    select 1 from public.staff where id = _requested and active and status in ('available', 'busy')
  ) then
    return round(_rem_requested + _mine + _any / _barbers);
  end if;
  return round(_avg_remaining + (_any + _specific) / _barbers);
end;
$$;

-- Límite de frecuencia genérico (ventana deslizante simple). true = permitido.
create table private.rate_limits (
  key text not null,
  at timestamptz not null default now()
);
create index rate_limits_key_at on private.rate_limits (key, at);

create function private.hit_rate_limit(_key text, _max int, _window interval) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  delete from private.rate_limits where at < now() - interval '1 day';
  if (select count(*) from private.rate_limits where key = _key and at > now() - _window) >= _max then
    return false;
  end if;
  insert into private.rate_limits (key) values (_key);
  return true;
end;
$$;

-- ---------------------------------------------------------------------------
-- "Sacá tu número" (3.1): datos públicos del local por su dirección
-- ---------------------------------------------------------------------------
create function public.get_public_branch(_slug text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'org_name', o.name, 'slug', o.slug,
    'open', public.has_module(o.id, 'public_queue') and public.org_can_write(o.id),
    'branches', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', b.id, 'name', b.name, 'address', b.address, 'qr_enabled', b.qr_checkin_enabled,
        'waiting', (select count(*) from public.visits v
                    where v.branch_id = b.id and v.service_date = public.branch_service_date(b.id) and v.status = 'waiting'),
        'wait_min', private.estimate_wait(b.id, 2147483647, null),
        'staff', coalesce((
          select jsonb_agg(jsonb_build_object('id', s.id, 'name', s.display_name, 'status', s.status, 'photo_url', s.photo_url)
                           order by s.chair_label nulls last, s.display_name)
          from public.staff s where s.branch_id = b.id and s.active and s.status <> 'off'
        ), '[]'::jsonb)
      ) order by b.created_at)
      from public.branches b where b.org_id = o.id and b.active
    ), '[]'::jsonb)
  )
  from public.organizations o where o.slug = lower(trim(_slug));
$$;

-- ---------------------------------------------------------------------------
-- Sacar número por QR. Solo la llama el servidor (clave secreta) después de validar
-- la IP; nunca el navegador. Respeta QR on/off, prueba vencida y límites anti-abuso.
-- ---------------------------------------------------------------------------
create function public.public_create_visit(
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
  select max_active_tickets_per_phone into _max from public.org_settings where org_id = _org;

  -- Máximo de turnos activos por celular y por dispositivo.
  if _phone is not null and (select count(*) from public.visits where branch_id = _branch and service_date = _date
                             and customer_phone = _phone and status in ('waiting', 'called')) >= _max then
    raise exception 'Ya tenés un número activo con ese celular' using errcode = 'P0001', hint = 'limit_phone';
  end if;
  if not private.hit_rate_limit('ip:' || coalesce(_ip_key, '?'), 10, interval '10 minutes')
     or not private.hit_rate_limit('dev:' || coalesce(_device_key, '?'), 5, interval '10 minutes') then
    raise exception 'Demasiados intentos. Esperá unos minutos o pedí tu número en el mostrador.' using errcode = 'P0001', hint = 'rate';
  end if;

  insert into public.queue_counters (org_id, branch_id, service_date, last_no)
  values (_org, _branch, _date, 1)
  on conflict (branch_id, service_date) do update set last_no = public.queue_counters.last_no + 1
  returning last_no into _no;

  insert into public.visits (org_id, branch_id, service_date, ticket_no, customer_name, customer_phone, requested_staff_id, source, created_by)
  values (_org, _branch, _date, _no, trim(_customer_name), _phone, _requested_staff, 'qr', null)
  returning * into _v;

  perform private.audit(_org, 'visit.created_qr', 'visits', _v.id, jsonb_build_object('ticket_no', _no));
  perform private.emit_event(_org, 'visit.created', jsonb_build_object('visit_id', _v.id, 'branch_id', _branch, 'source', 'qr'));
  return jsonb_build_object('public_token', _v.public_token, 'ticket_no', _no);
end;
$$;

-- ---------------------------------------------------------------------------
-- Seguimiento del turno (3.3)
-- ---------------------------------------------------------------------------
create function public.get_visit_status(_token text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'ticket_no', v.ticket_no, 'name', private.public_name(v.customer_name), 'status', v.status,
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

-- "No voy a poder ir": el token es el permiso (solo mientras espera).
create function public.cancel_visit_by_token(_token text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  _v public.visits;
begin
  select * into _v from public.visits where public_token = _token for update;
  if not found then
    raise exception 'Ese turno no existe' using errcode = 'P0002';
  end if;
  if _v.status <> 'waiting' then
    raise exception 'Tu turno ya no se puede cancelar' using errcode = 'P0001';
  end if;
  update public.visits set status = 'cancelled', cancelled_at = now() where id = _v.id;
  perform private.audit(_v.org_id, 'visit.cancelled_by_client', 'visits', _v.id);
  perform private.emit_event(_v.org_id, 'visit.cancelled', jsonb_build_object('visit_id', _v.id, 'branch_id', _v.branch_id, 'by', 'client'));
  return jsonb_build_object('status', 'cancelled');
end;
$$;

-- ---------------------------------------------------------------------------
-- TV de sala de espera (4.1)
-- ---------------------------------------------------------------------------
create function public.get_display_state(_display_token text) returns jsonb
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
      where v.branch_id = b.id and v.service_date = b.d and v.status = 'called'
    ), '[]'::jsonb),
    'in_service', coalesce((
      select jsonb_agg(jsonb_build_object('ticket_no', v.ticket_no, 'name', private.public_name(v.customer_name),
                                          'staff', s.display_name, 'chair', s.chair_label, 'photo_url', s.photo_url)
                       order by s.chair_label nulls last)
      from public.visits v left join public.staff s on s.id = v.served_by_staff_id
      where v.branch_id = b.id and v.service_date = b.d and v.status = 'in_service'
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

-- ---------------------------------------------------------------------------
-- Permisos: lectura pública por token/slug; crear número solo desde el servidor.
-- ---------------------------------------------------------------------------
revoke all on function public.get_public_branch(text), public.get_visit_status(text),
  public.get_display_state(text), public.cancel_visit_by_token(text) from public;
grant execute on function public.get_public_branch(text), public.get_visit_status(text),
  public.get_display_state(text), public.cancel_visit_by_token(text) to anon, authenticated;
revoke all on function public.public_create_visit(text, uuid, text, text, uuid, text, text) from public, anon, authenticated;
grant execute on function public.public_create_visit(text, uuid, text, text, uuid, text, text) to service_role;
revoke all on function private.public_name(text), private.visit_minutes(uuid), private.estimate_wait(uuid, int, uuid),
  private.hit_rate_limit(text, int, interval) from public, anon, authenticated;
revoke all on private.rate_limits from public, anon, authenticated;
