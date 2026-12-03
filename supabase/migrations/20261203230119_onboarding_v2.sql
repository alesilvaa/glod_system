-- Registro (análisis 03/12/2026): el celular se guarda junto con el negocio, un doble envío no crea
-- dos negocios, el equipo inicial se guarda en una sola operación (reintentar no duplica) y el dueño
-- ve sus "Primeros pasos".

-- Nueva firma (+ _contact_phone). Se borra la anterior para que no haya dos versiones ambiguas.
drop function public.create_organization(text, text, text);
create function public.create_organization(_name text, _slug text, _branch_name text default 'Casa Central',
                                           _contact_phone text default null)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  _uid uuid := auth.uid();
  _org uuid;
  _branch uuid;
  _phone text := nullif(regexp_replace(coalesce(_contact_phone, ''), '[^0-9]', '', 'g'), '');
  _existing record;
begin
  if _uid is null then
    raise exception 'Tenés que iniciar sesión' using errcode = '42501';
  end if;

  -- Doble toque o reintento: el mismo dueño, el mismo nombre, hace menos de 10 minutos → el mismo negocio.
  select o.id as org_id, (select b.id from public.branches b where b.org_id = o.id order by b.created_at limit 1) as branch_id
  into _existing
  from public.organizations o join public.memberships m on m.org_id = o.id and m.user_id = _uid and m.role = 'owner'
  where lower(trim(o.name)) = lower(trim(_name)) and o.created_at > now() - interval '10 minutes'
  order by o.created_at desc limit 1;
  if found then
    return jsonb_build_object('org_id', _existing.org_id, 'branch_id', _existing.branch_id, 'repeated', true);
  end if;

  if _phone like '09%' then
    _phone := '595' || substr(_phone, 2); -- 0981… → 595981… (formato de WhatsApp)
  end if;
  if _phone is not null and length(_phone) not between 9 and 15 then
    raise exception 'Revisá tu WhatsApp (ej. 0981 123 456)' using errcode = 'P0001';
  end if;

  -- Freno de abuso: hasta 5 negocios propios por usuario.
  if (select count(*) from public.memberships where user_id = _uid and role = 'owner') >= 5 then
    raise exception 'Llegaste al máximo de negocios por cuenta' using errcode = 'P0001';
  end if;

  if exists (select 1 from public.organizations where slug = lower(trim(_slug))) then
    raise exception 'Esa dirección ya está en uso' using errcode = '23505', hint = 'slug_taken';
  end if;

  insert into public.organizations (name, slug, contact_phone)
  values (trim(_name), lower(trim(_slug)), _phone)
  returning id into _org;

  insert into public.subscriptions (org_id, status, trial_ends_at)
  values (_org, 'trialing', private.local_midnight_after(_org, now(), 10));

  insert into public.branches (org_id, name) values (_org, trim(_branch_name)) returning id into _branch;
  insert into public.memberships (org_id, user_id, role) values (_org, _uid, 'owner');
  insert into public.org_settings (org_id) values (_org);

  perform private.audit(_org, 'organization.created', 'organizations', _org);
  perform private.emit_event(_org, 'org.created', jsonb_build_object('org_id', _org, 'branch_id', _branch));

  return jsonb_build_object('org_id', _org, 'branch_id', _branch, 'repeated', false);
end;
$$;

-- Equipo inicial del paso 3. Reintentar es seguro: no repite barberos ni servicios por nombre.
-- _services: [{"name": "Corte", "price_gs": 50000, "duration_min": 30}]
create function public.setup_starter_team(_branch uuid, _barbers text[], _services jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  _org uuid;
  _name text;
  _s jsonb;
  _chairs int;
  _added_staff int := 0;
  _added_services int := 0;
begin
  select org_id into _org from public.branches where id = _branch;
  if _org is null or not public.can_access_branch(_branch)
     or not public.has_role(_org, array['owner', 'manager']::public.member_role[]) then
    raise exception 'No tenés permiso para armar el equipo' using errcode = '42501';
  end if;
  if not public.org_can_write(_org) then
    raise exception 'Tu cuenta está en solo lectura' using errcode = '42501';
  end if;
  if coalesce(array_length(_barbers, 1), 0) > 20 or jsonb_array_length(coalesce(_services, '[]')) > 20 then
    raise exception 'Demasiados datos de una vez' using errcode = 'P0001';
  end if;

  select count(*) into _chairs from public.staff where branch_id = _branch;
  foreach _name in array coalesce(_barbers, '{}') loop
    _name := trim(_name);
    continue when _name = '' or exists (
      select 1 from public.staff where branch_id = _branch and active and lower(display_name) = lower(_name));
    if length(_name) > 40 then
      raise exception 'El nombre del barbero es muy largo' using errcode = 'P0001';
    end if;
    _chairs := _chairs + 1;
    -- El tope de barberos del plan lo aplica el trigger de staff (y deshace todo si se pasa).
    insert into public.staff (org_id, branch_id, display_name, chair_label) values (_org, _branch, _name, 'Sillón ' || _chairs);
    _added_staff := _added_staff + 1;
  end loop;

  for _s in select * from jsonb_array_elements(coalesce(_services, '[]')) loop
    if length(trim(coalesce(_s ->> 'name', ''))) < 2 or (_s ->> 'price_gs')::bigint < 0 then
      raise exception 'Revisá los servicios: nombre y precio' using errcode = 'P0001';
    end if;
    insert into public.services (org_id, name, price_gs, duration_min, sort)
    values (_org, trim(_s ->> 'name'), (_s ->> 'price_gs')::bigint, coalesce((_s ->> 'duration_min')::int, 30), _added_services + 1)
    on conflict (org_id, lower(name)) do nothing;
    if found then
      _added_services := _added_services + 1;
    end if;
  end loop;

  return jsonb_build_object('staff', _added_staff, 'services', _added_services);
end;
$$;

-- Avance de "Primeros pasos" (lo mismo que ve el backoffice). Dueño y encargado.
create function public.get_setup_progress(_org uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.has_role(_org, array['owner', 'manager']::public.member_role[]) then
    raise exception 'No tenés permiso para ver esto' using errcode = '42501';
  end if;
  return private.org_usage(_org) -> 'steps';
end;
$$;

do $$
declare f text;
begin
  foreach f in array array[
    'create_organization(text, text, text, text)', 'setup_starter_team(uuid, text[], jsonb)', 'get_setup_progress(uuid)'
  ] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
