-- Rebanada 6 · Onboarding, invitaciones por correo, miembros, suscripción (tarea diaria) y backoffice.

-- ---------------------------------------------------------------------------
-- Suscripción: columnas para el ciclo de vida y el pedido de plan
-- ---------------------------------------------------------------------------
alter table public.subscriptions
  add column expired_at timestamptz,
  add column trial_ending_notified_at timestamptz,
  add column requested_plan_code text references public.plans (code),
  add column requested_at timestamptz;

-- Estado efectivo: prueba vencida o período pago vencido = 'expired' aunque el cron no haya corrido.
create or replace function public.subscription_status(_org uuid) returns public.subscription_status
language sql stable security definer set search_path = '' as $$
  select case
    when s.status = 'trialing' and s.trial_ends_at <= now() then 'expired'::public.subscription_status
    when s.status = 'active' and s.current_period_end is not null and s.current_period_end <= now()
      then 'expired'::public.subscription_status
    else s.status
  end
  from public.subscriptions s where s.org_id = _org;
$$;

-- ---------------------------------------------------------------------------
-- Administradores de la plataforma (equipo de Glød). Sin acceso por la API.
-- ---------------------------------------------------------------------------
create table public.platform_admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.platform_admins enable row level security;
revoke all on public.platform_admins from anon, authenticated;

create function private.is_platform_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.platform_admins where user_id = (select auth.uid()));
$$;

-- ---------------------------------------------------------------------------
-- Integridad: un barbero solo se vincula a un usuario que es miembro del negocio.
-- ---------------------------------------------------------------------------
create function private.staff_user_is_member() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.user_id is not null and not exists (
    select 1 from public.memberships where org_id = new.org_id and user_id = new.user_id
  ) then
    raise exception 'Ese usuario no es parte del negocio' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
create trigger staff_user_is_member before insert or update of user_id on public.staff
  for each row execute function private.staff_user_is_member();

-- ---------------------------------------------------------------------------
-- Invitaciones (el correo lo manda Supabase Auth desde el servidor)
-- ---------------------------------------------------------------------------
create table public.invitations (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id) on delete cascade,
  email text not null check (email = lower(trim(email)) and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  role public.member_role not null check (role <> 'owner'),
  branch_ids uuid[],
  staff_id uuid,
  token text not null unique default encode(extensions.gen_random_bytes(24), 'hex'),
  invited_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '7 days',
  accepted_at timestamptz,
  accepted_by uuid,
  revoked_at timestamptz,
  foreign key (staff_id, org_id) references public.staff (id, org_id)
);
create index invitations_org_idx on public.invitations (org_id, created_at desc);
create unique index invitations_one_pending on public.invitations (org_id, email)
  where accepted_at is null and revoked_at is null;

alter table public.invitations enable row level security;
create policy invitations_select on public.invitations for select to authenticated
  using (public.has_role(org_id, array['owner']::public.member_role[]));
revoke insert, update, delete on public.invitations from anon, authenticated;

create function public.create_invitation(_org uuid, _email text, _role public.member_role,
                                         _branch_ids uuid[] default null, _staff uuid default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  _mail text := lower(trim(coalesce(_email, '')));
  _inv public.invitations;
begin
  if not public.has_role(_org, array['owner']::public.member_role[]) then
    raise exception 'Solo el dueño invita gente' using errcode = '42501';
  end if;
  if not public.org_can_write(_org) then
    raise exception 'Tu cuenta está en solo lectura' using errcode = '42501';
  end if;
  if _role = 'owner' then
    raise exception 'No se puede invitar como dueño' using errcode = 'P0001';
  end if;
  if _mail !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'El correo no es válido' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.memberships m join auth.users u on u.id = m.user_id
             where m.org_id = _org and lower(u.email) = _mail) then
    raise exception 'Esa persona ya es parte del equipo' using errcode = 'P0001';
  end if;
  if _branch_ids is not null and exists (
    select 1 from unnest(_branch_ids) b where not exists (select 1 from public.branches where id = b and org_id = _org)
  ) then
    raise exception 'Sucursal inválida' using errcode = 'P0001';
  end if;
  if _staff is not null and not exists (
    select 1 from public.staff where id = _staff and org_id = _org and user_id is null
  ) then
    raise exception 'Ese barbero ya tiene usuario o no existe' using errcode = 'P0001';
  end if;

  -- Reenviar: la invitación pendiente anterior se reemplaza.
  update public.invitations set revoked_at = now()
  where org_id = _org and email = _mail and accepted_at is null and revoked_at is null;

  insert into public.invitations (org_id, email, role, branch_ids, staff_id)
  values (_org, _mail, _role, _branch_ids, _staff) returning * into _inv;
  perform private.audit(_org, 'invitation.created', 'invitations', _inv.id, jsonb_build_object('role', _role));
  return jsonb_build_object('id', _inv.id, 'token', _inv.token, 'email', _inv.email,
    'user_exists', exists (select 1 from auth.users where lower(email) = _mail));
end;
$$;

create function public.revoke_invitation(_invitation uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  _org uuid;
begin
  select org_id into _org from public.invitations where id = _invitation and accepted_at is null and revoked_at is null;
  if _org is null or not public.has_role(_org, array['owner']::public.member_role[]) then
    raise exception 'Esa invitación no existe' using errcode = 'P0002';
  end if;
  update public.invitations set revoked_at = now() where id = _invitation;
  perform private.audit(_org, 'invitation.revoked', 'invitations', _invitation);
end;
$$;

-- Lo que ve quien abre el enlace (ya con sesión).
create function public.get_invitation(_token text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'org_name', o.name, 'role', i.role, 'email', i.email,
    'status', case
      when i.revoked_at is not null then 'revoked'
      when i.accepted_at is not null then 'accepted'
      when i.expires_at <= now() then 'expired'
      else 'pending' end,
    'email_matches', lower(coalesce((select email from auth.users where id = (select auth.uid())), '')) = i.email,
    -- Cuenta creada por invitación que todavía no eligió contraseña (la app marca password_set al guardarla).
    'needs_password', coalesce((select invited_at is not null and coalesce((raw_user_meta_data ->> 'password_set')::boolean, false) = false
                                from auth.users where id = (select auth.uid())), false)
  )
  from public.invitations i join public.organizations o on o.id = i.org_id
  where i.token = _token;
$$;

create function public.accept_invitation(_token text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  _uid uuid := auth.uid();
  _inv public.invitations;
  _branch uuid;
begin
  if _uid is null then
    raise exception 'Tenés que iniciar sesión' using errcode = '42501';
  end if;
  select * into _inv from public.invitations where token = _token for update;
  if not found or _inv.revoked_at is not null then
    raise exception 'La invitación no existe o fue anulada' using errcode = 'P0001';
  end if;
  if _inv.accepted_at is not null then
    raise exception 'La invitación ya fue usada' using errcode = 'P0001';
  end if;
  if _inv.expires_at <= now() then
    raise exception 'La invitación venció. Pedile al dueño que te mande otra' using errcode = 'P0001';
  end if;
  if (select lower(email) from auth.users where id = _uid) <> _inv.email then
    raise exception 'Esta invitación es para otro correo' using errcode = '42501';
  end if;
  if exists (select 1 from public.memberships where org_id = _inv.org_id and user_id = _uid) then
    raise exception 'Ya sos parte de este negocio' using errcode = 'P0001';
  end if;

  insert into public.memberships (org_id, user_id, role, branch_ids) values (_inv.org_id, _uid, _inv.role, _inv.branch_ids);
  if _inv.staff_id is not null then
    update public.staff set user_id = _uid where id = _inv.staff_id and user_id is null;
  end if;
  update public.invitations set accepted_at = now(), accepted_by = _uid where id = _inv.id;
  perform private.audit(_inv.org_id, 'invitation.accepted', 'invitations', _inv.id);

  select coalesce(_inv.branch_ids[1], (select id from public.branches where org_id = _inv.org_id and active order by created_at limit 1))
  into _branch;
  return jsonb_build_object('org_id', _inv.org_id, 'branch_id', _branch, 'role', _inv.role);
end;
$$;

-- ---------------------------------------------------------------------------
-- Miembros del equipo (5.6)
-- ---------------------------------------------------------------------------
create function public.list_members(_org uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.has_role(_org, array['owner', 'manager']::public.member_role[]) then
    raise exception 'No tenés permiso para ver el equipo' using errcode = '42501';
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', m.id, 'user_id', m.user_id, 'role', m.role, 'branch_ids', m.branch_ids,
      'email', u.email, 'name', u.raw_user_meta_data ->> 'full_name',
      'staff', (select jsonb_build_object('id', s.id, 'name', s.display_name) from public.staff s
                where s.org_id = _org and s.user_id = m.user_id limit 1),
      'is_me', m.user_id = (select auth.uid())
    ) order by array_position(array['owner', 'manager', 'reception', 'barber']::public.member_role[], m.role), u.email)
    from public.memberships m join auth.users u on u.id = m.user_id
    where m.org_id = _org
  ), '[]'::jsonb);
end;
$$;

create function public.change_member_role(_membership uuid, _role public.member_role, _branch_ids uuid[] default null)
returns void language plpgsql security definer set search_path = '' as $$
declare
  _m public.memberships;
begin
  select * into _m from public.memberships where id = _membership for update;
  if not found or not public.has_role(_m.org_id, array['owner']::public.member_role[]) then
    raise exception 'Solo el dueño cambia roles' using errcode = '42501';
  end if;
  if not public.org_can_write(_m.org_id) then
    raise exception 'Tu cuenta está en solo lectura' using errcode = '42501';
  end if;
  update public.memberships set role = _role, branch_ids = case when _role in ('owner', 'manager') then null else _branch_ids end
  where id = _membership;
  perform private.audit(_m.org_id, 'member.role_changed', 'memberships', _membership,
    jsonb_build_object('from', _m.role, 'to', _role));
end;
$$;

create function public.remove_member(_membership uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  _m public.memberships;
begin
  select * into _m from public.memberships where id = _membership for update;
  if not found or not public.has_role(_m.org_id, array['owner']::public.member_role[]) then
    raise exception 'Solo el dueño quita gente del equipo' using errcode = '42501';
  end if;
  if _m.user_id = auth.uid() then
    raise exception 'No podés quitarte a vos mismo' using errcode = 'P0001';
  end if;
  update public.staff set user_id = null where org_id = _m.org_id and user_id = _m.user_id;
  delete from public.memberships where id = _membership;
  perform private.audit(_m.org_id, 'member.removed', 'memberships', _membership, jsonb_build_object('role', _m.role));
end;
$$;

-- ---------------------------------------------------------------------------
-- Onboarding y configuración
-- ---------------------------------------------------------------------------
create function public.slug_available(_slug text) returns boolean
language sql stable security definer set search_path = '' as $$
  select lower(trim(_slug)) ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(trim(_slug)) between 3 and 48
     and not exists (select 1 from public.organizations where slug = lower(trim(_slug)))
     and lower(trim(_slug)) not in ('admin', 'api', 'app', 'backoffice', 'glod', 'panel', 'soporte', 'www');
$$;

create function public.request_plan(_org uuid, _plan text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.has_role(_org, array['owner']::public.member_role[]) then
    raise exception 'Solo el dueño elige el plan' using errcode = '42501';
  end if;
  if not exists (select 1 from public.plans where code = _plan and active) then
    raise exception 'Ese plan no existe' using errcode = 'P0001';
  end if;
  update public.subscriptions set requested_plan_code = _plan, requested_at = now(), updated_at = now() where org_id = _org;
  perform private.audit(_org, 'plan.requested', 'subscriptions', _org, jsonb_build_object('plan', _plan));
  perform private.emit_event(_org, 'plan.requested', jsonb_build_object('plan', _plan));
end;
$$;

-- Regenerar el enlace de la TV (el anterior deja de funcionar).
create function public.regenerate_display_token(_branch uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare
  _org uuid;
  _token text := encode(extensions.gen_random_bytes(24), 'hex');
begin
  select org_id into _org from public.branches where id = _branch;
  if _org is null or not public.has_role(_org, array['owner']::public.member_role[]) then
    raise exception 'Solo el dueño cambia el enlace de la TV' using errcode = '42501';
  end if;
  update public.branches set display_token = _token where id = _branch;
  perform private.audit(_org, 'branch.display_token_regenerated', 'branches', _branch);
  return _token;
end;
$$;

-- ---------------------------------------------------------------------------
-- Tarea diaria de suscripciones (pg_cron)
-- ---------------------------------------------------------------------------
create function private.subscription_tick() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  _ending int; _expired int; _canceled int;
begin
  -- Aviso: la prueba termina en menos de 2 días.
  with s as (
    update public.subscriptions set trial_ending_notified_at = now()
    where status = 'trialing' and trial_ending_notified_at is null
      and trial_ends_at > now() and trial_ends_at <= now() + interval '2 days'
    returning org_id, trial_ends_at
  ), e as (
    insert into public.domain_events (org_id, name, payload)
    select org_id, 'trial.ending', jsonb_build_object('trial_ends_at', trial_ends_at) from s
    returning 1
  ) select count(*) into _ending from e;

  -- Prueba o período pago vencido → solo lectura (gracia de 7 días).
  with s as (
    update public.subscriptions set status = 'expired', expired_at = now(), updated_at = now()
    where (status = 'trialing' and trial_ends_at <= now())
       or (status = 'active' and current_period_end is not null and current_period_end <= now())
    returning org_id
  ) select count(*) into _expired from s;

  -- Fin de la gracia → cancelado (los datos se conservan).
  with s as (
    update public.subscriptions set status = 'canceled', updated_at = now()
    where status = 'expired' and expired_at <= now() - interval '7 days'
    returning org_id
  ) select count(*) into _canceled from s;

  return jsonb_build_object('trial_ending', _ending, 'expired', _expired, 'canceled', _canceled);
end;
$$;

create extension if not exists pg_cron with schema pg_catalog;
select cron.schedule('glod-subscription-tick', '0 7 * * *', $$ select private.subscription_tick() $$); -- 04:00 Asunción

-- ---------------------------------------------------------------------------
-- Backoffice (solo administradores de la plataforma)
-- ---------------------------------------------------------------------------
create function private.assert_platform_admin() returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_platform_admin() then
    raise exception 'Solo el equipo de Glød' using errcode = '42501';
  end if;
end;
$$;

create function public.bo_is_admin() returns boolean
language sql stable security definer set search_path = '' as $$ select private.is_platform_admin(); $$;

create function public.bo_list_orgs() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.assert_platform_admin();
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', o.id, 'name', o.name, 'slug', o.slug, 'created_at', o.created_at,
      'status', public.subscription_status(o.id), 'plan_code', s.plan_code,
      'requested_plan_code', s.requested_plan_code, 'requested_at', s.requested_at,
      'trial_ends_at', s.trial_ends_at, 'current_period_end', s.current_period_end,
      'branches', (select count(*) from public.branches b where b.org_id = o.id and b.active),
      'staff', (select count(*) from public.staff st where st.org_id = o.id and st.active),
      'max_branches', public.org_limit(o.id, 'max_branches'),
      'owner_email', (select u.email from public.memberships m join auth.users u on u.id = m.user_id
                      where m.org_id = o.id and m.role = 'owner' order by m.created_at limit 1),
      'sales_30d', (select count(*) from public.sales x where x.org_id = o.id and x.status = 'completed'
                    and x.created_at > now() - interval '30 days')
    ) order by s.requested_at desc nulls last, o.created_at desc)
    from public.organizations o join public.subscriptions s on s.org_id = o.id
  ), '[]'::jsonb);
end;
$$;

create function public.bo_extend_trial(_org uuid, _days int) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.assert_platform_admin();
  if _days is null or _days not between 1 and 60 then
    raise exception 'Entre 1 y 60 días' using errcode = 'P0001';
  end if;
  update public.subscriptions
  set status = 'trialing', trial_ends_at = greatest(coalesce(trial_ends_at, now()), now()) + make_interval(days => _days),
      expired_at = null, trial_ending_notified_at = null, updated_at = now()
  where org_id = _org and status in ('trialing', 'expired');
  if not found then
    raise exception 'Solo se extiende una prueba (en curso o vencida)' using errcode = 'P0001';
  end if;
  perform private.audit(_org, 'bo.trial_extended', 'subscriptions', _org, jsonb_build_object('days', _days));
end;
$$;

-- Activar un plan pago (cobro manual por transferencia).
create function public.bo_activate_plan(_org uuid, _plan text, _months int default 1) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.assert_platform_admin();
  if not exists (select 1 from public.plans where code = _plan and active) then
    raise exception 'Ese plan no existe' using errcode = 'P0001';
  end if;
  if _months is null or _months not between 1 and 12 then
    raise exception 'Entre 1 y 12 meses' using errcode = 'P0001';
  end if;
  update public.subscriptions
  set status = 'active', plan_code = _plan,
      current_period_end = greatest(coalesce(case when plan_code = _plan then current_period_end end, now()), now())
                           + make_interval(months => _months),
      requested_plan_code = null, requested_at = null, expired_at = null, updated_at = now()
  where org_id = _org;
  -- Los módulos que vienen con la prueba dejan de valer; los add-ons se activan aparte.
  delete from public.org_modules where org_id = _org and source = 'trial';
  perform private.audit(_org, 'bo.plan_activated', 'subscriptions', _org, jsonb_build_object('plan', _plan, 'months', _months));
end;
$$;

-- Sucursales extra (add-on): suma al límite del plan.
create function public.bo_set_extra_branches(_org uuid, _extra int) returns void
language plpgsql security definer set search_path = '' as $$
declare
  _base int;
begin
  perform private.assert_platform_admin();
  if _extra is null or _extra not between 0 and 20 then
    raise exception 'Entre 0 y 20 sucursales extra' using errcode = 'P0001';
  end if;
  select l.value into _base from public.plan_limits l
  where l.key = 'max_branches' and l.plan_code = (select coalesce(plan_code, 'multi') from public.subscriptions where org_id = _org);
  delete from public.org_limit_overrides where org_id = _org and key = 'max_branches';
  if _extra > 0 and _base is not null then
    insert into public.org_limit_overrides (org_id, key, value) values (_org, 'max_branches', _base + _extra);
  end if;
  perform private.audit(_org, 'bo.extra_branches', 'org_limit_overrides', _org, jsonb_build_object('extra', _extra));
end;
$$;

-- ---------------------------------------------------------------------------
-- Permisos
-- ---------------------------------------------------------------------------
do $$
declare f text;
begin
  foreach f in array array[
    'create_invitation(uuid, text, public.member_role, uuid[], uuid)', 'revoke_invitation(uuid)',
    'get_invitation(text)', 'accept_invitation(text)', 'list_members(uuid)',
    'change_member_role(uuid, public.member_role, uuid[])', 'remove_member(uuid)',
    'request_plan(uuid, text)', 'regenerate_display_token(uuid)', 'bo_is_admin()', 'bo_list_orgs()',
    'bo_extend_trial(uuid, int)', 'bo_activate_plan(uuid, text, int)', 'bo_set_extra_branches(uuid, int)'
  ] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
-- La disponibilidad de la dirección se consulta antes de tener cuenta.
grant execute on function public.slug_available(text) to anon, authenticated;
