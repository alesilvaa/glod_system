-- Fila: corregir un turno (nombre mal escrito, otro barbero, otro servicio) e historial por día.

-- Corregir un turno. Nombre y celular: mientras no terminó. Barbero pedido y servicio: solo en espera.
create function public.update_visit(_visit uuid, _customer_name text, _customer_phone text,
                                    _requested_staff uuid, _service uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  _v public.visits := private.lock_visit(_visit);
  _org uuid := private.assert_queue_access(_v.branch_id);
  _phone text := nullif(regexp_replace(coalesce(_customer_phone, ''), '[^0-9]', '', 'g'), '');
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

  update public.visits
  set customer_name = trim(_customer_name), customer_phone = _phone,
      requested_staff_id = _requested_staff, estimated_service_id = _service
  where id = _visit returning * into _v;
  perform private.audit(_org, 'visit.updated', 'visits', _visit,
    jsonb_build_object('before', _before, 'after', jsonb_build_object('name', _v.customer_name,
      'requested_staff_id', _v.requested_staff_id, 'service_id', _v.estimated_service_id)));
  return private.visit_json(_v);
end;
$$;

-- Historial de un día (security invoker: RLS decide qué sucursales ve cada uno).
create function public.get_queue_day(_branch uuid, _date date) returns jsonb
language sql stable security invoker set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', v.id, 'ticket_no', v.ticket_no, 'customer_name', v.customer_name, 'status', v.status, 'source', v.source,
    'requested_staff', (select display_name from public.staff where id = v.requested_staff_id),
    'served_by', (select display_name from public.staff where id = v.served_by_staff_id),
    'service', (select name from public.services where id = v.estimated_service_id),
    'created_at', v.created_at, 'called_at', v.called_at, 'started_at', v.started_at,
    'finished_at', v.finished_at, 'cancelled_at', v.cancelled_at,
    'wait_min', case when v.called_at is not null then round(extract(epoch from v.called_at - v.created_at) / 60) end,
    'service_min', case when v.finished_at is not null and v.started_at is not null
                        then round(extract(epoch from v.finished_at - v.started_at) / 60) end,
    'items', coalesce((select jsonb_agg(coalesce(sv.name, p.name) || case when i.qty > 1 then ' ×' || i.qty else '' end)
                       from public.visit_items i
                       left join public.services sv on sv.id = i.service_id
                       left join public.products p on p.id = i.product_id
                       where i.visit_id = v.id), '[]'::jsonb),
    'sale_total_gs', (select s.total_gs from public.sales s where s.visit_id = v.id and s.status = 'completed' limit 1)
  ) order by v.ticket_no), '[]'::jsonb)
  from public.visits v
  where v.branch_id = _branch and v.service_date = _date and public.can_access_branch(_branch);
$$;

do $$
declare f text;
begin
  foreach f in array array['update_visit(uuid, text, text, uuid, uuid)', 'get_queue_day(uuid, date)'] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
