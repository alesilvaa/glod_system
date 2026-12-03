-- Seguridad (análisis 03/12/2026):
-- 1. El equipo de un negocio solo se maneja con las RPC (invitar, cambiar rol, quitar, salir).
--    Antes un dueño podía insertar en memberships a cualquier usuario, sin invitación y con un rol
--    que su plan no incluye (encargado en el Inicial).
-- 2. De organizations y branches solo se editan las columnas que usa la app. Antes se podía
--    cambiar la dirección pública (rompe los carteles QR), la zona horaria, la fecha de alta o
--    el enlace de la TV.
-- 3. QR: el límite por IP es por local (muchos clientes comparten IP en la red celular).

-- 1. Equipo
drop policy memberships_insert on public.memberships;
drop policy memberships_update on public.memberships;
drop policy memberships_delete on public.memberships;
revoke insert, update, delete on public.memberships from anon, authenticated;

-- 2. Columnas editables
revoke update on public.organizations from anon, authenticated;
grant update (name, contact_phone) on public.organizations to authenticated;

revoke insert, update on public.branches from anon, authenticated;
grant insert (org_id, name, address, active, qr_checkin_enabled) on public.branches to authenticated;
grant update (name, address, active, qr_checkin_enabled) on public.branches to authenticated;

-- 3. Límite del QR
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

  insert into public.visits (org_id, branch_id, service_date, ticket_no, customer_name, customer_phone, requested_staff_id, source, created_by)
  values (_org, _branch, _date, _no, trim(_customer_name), _phone, _requested_staff, 'qr', null)
  returning * into _v;

  perform private.audit(_org, 'visit.created_qr', 'visits', _v.id, jsonb_build_object('ticket_no', _no));
  perform private.emit_event(_org, 'visit.created', jsonb_build_object('visit_id', _v.id, 'branch_id', _branch, 'source', 'qr'));
  return jsonb_build_object('public_token', _v.public_token, 'ticket_no', _no);
end;
$$;
