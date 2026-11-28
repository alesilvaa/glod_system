-- Gestión de miembros: ficha completa, sucursales, vínculo con su barbero y salir de un negocio.

-- Ficha de cada miembro (con último ingreso y desde cuándo está).
create or replace function public.list_members(_org uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.has_role(_org, array['owner', 'manager']::public.member_role[]) then
    raise exception 'No tenés permiso para ver el equipo' using errcode = '42501';
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', m.id, 'user_id', m.user_id, 'role', m.role, 'branch_ids', m.branch_ids,
      'email', u.email, 'name', u.raw_user_meta_data ->> 'full_name',
      'member_since', m.created_at, 'last_sign_in_at', u.last_sign_in_at,
      'staff', (select jsonb_build_object('id', s.id, 'name', s.display_name, 'branch_id', s.branch_id) from public.staff s
                where s.org_id = _org and s.user_id = m.user_id limit 1),
      'is_me', m.user_id = (select auth.uid())
    ) order by array_position(array['owner', 'manager', 'reception', 'barber']::public.member_role[], m.role), u.email)
    from public.memberships m join auth.users u on u.id = m.user_id
    where m.org_id = _org
  ), '[]'::jsonb);
end;
$$;

-- Vincular (o desvincular con null) el usuario de un miembro con un barbero del negocio.
create function public.link_member_staff(_membership uuid, _staff uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  _m public.memberships;
begin
  select * into _m from public.memberships where id = _membership;
  if not found or not public.has_role(_m.org_id, array['owner', 'manager']::public.member_role[]) then
    raise exception 'No tenés permiso para cambiar esto' using errcode = '42501';
  end if;
  if not public.org_can_write(_m.org_id) then
    raise exception 'Tu cuenta está en solo lectura' using errcode = '42501';
  end if;
  if _staff is not null and not exists (
    select 1 from public.staff where id = _staff and org_id = _m.org_id and (user_id is null or user_id = _m.user_id)
  ) then
    raise exception 'Ese barbero ya está vinculado a otra persona' using errcode = 'P0001';
  end if;
  update public.staff set user_id = null where org_id = _m.org_id and user_id = _m.user_id and id is distinct from _staff;
  if _staff is not null then
    update public.staff set user_id = _m.user_id where id = _staff;
  end if;
  perform private.audit(_m.org_id, 'member.staff_linked', 'memberships', _membership, jsonb_build_object('staff_id', _staff));
end;
$$;

-- Salir de un negocio (no el único dueño).
create function public.leave_org(_org uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  _m public.memberships;
begin
  select * into _m from public.memberships where org_id = _org and user_id = auth.uid();
  if not found then
    raise exception 'No sos parte de ese negocio' using errcode = 'P0002';
  end if;
  update public.staff set user_id = null where org_id = _org and user_id = _m.user_id;
  delete from public.memberships where id = _m.id; -- el trigger impide dejar el negocio sin dueño
  perform private.audit(_org, 'member.left', 'memberships', _m.id, jsonb_build_object('role', _m.role));
end;
$$;

do $$
declare f text;
begin
  foreach f in array array['link_member_staff(uuid, uuid)', 'leave_org(uuid)'] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
