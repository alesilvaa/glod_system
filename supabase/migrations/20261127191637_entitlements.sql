-- Rebanada 1 · Entitlements: planes, módulos, límites y suscripción (docs/architecture.md §5 y §8).
-- Decisión 27/11/2026: todos los planes traen el core completo; se diferencian solo por límites.
-- También: políticas de escritura de las tablas de plataforma, topes de límites y create_organization.

create type public.subscription_status as enum ('trialing', 'expired', 'active', 'canceled');
create type public.module_source as enum ('plan', 'addon', 'manual', 'trial');

-- ---------------------------------------------------------------------------
-- Catálogo (lectura pública: lo usa la página de planes)
-- ---------------------------------------------------------------------------
create table public.modules (
  code text primary key,
  name text not null,
  is_core boolean not null default false
);

create table public.plans (
  code text primary key,
  name text not null,
  price_gs bigint not null check (price_gs >= 0),
  sort int not null default 0,
  active boolean not null default true
);

create table public.plan_modules (
  plan_code text not null references public.plans (code),
  module_code text not null references public.modules (code),
  primary key (plan_code, module_code)
);

-- value null = ilimitado
create table public.plan_limits (
  plan_code text not null references public.plans (code),
  key text not null check (key in ('max_branches', 'max_staff', 'max_active_tickets_per_branch')),
  value int check (value is null or value >= 0),
  primary key (plan_code, key)
);

-- ---------------------------------------------------------------------------
-- Por negocio
-- ---------------------------------------------------------------------------
create table public.subscriptions (
  org_id uuid primary key references public.organizations (id) on delete cascade,
  -- null mientras está en prueba y no eligió plan.
  plan_code text references public.plans (code),
  status public.subscription_status not null default 'trialing',
  trial_ends_at timestamptz,
  current_period_end timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (status <> 'trialing' or trial_ends_at is not null),
  check (status <> 'active' or plan_code is not null)
);

create table public.org_modules (
  org_id uuid not null references public.organizations (id) on delete cascade,
  module_code text not null references public.modules (code),
  source public.module_source not null,
  enabled boolean not null default true,
  created_at timestamptz not null default now(),
  primary key (org_id, module_code)
);

create table public.org_limit_overrides (
  org_id uuid not null references public.organizations (id) on delete cascade,
  key text not null check (key in ('max_branches', 'max_staff', 'max_active_tickets_per_branch')),
  value int check (value is null or value >= 0),
  primary key (org_id, key)
);

-- ---------------------------------------------------------------------------
-- Datos del catálogo (son configuración del producto, no datos de prueba)
-- ---------------------------------------------------------------------------
insert into public.modules (code, name, is_core) values
  ('queue', 'Fila walk-in', true),
  ('catalog', 'Catálogo y equipo', true),
  ('sales', 'Cobro', true),
  ('inventory', 'Stock de productos', true),
  ('cash', 'Caja', true),
  ('commissions', 'Comisiones', true),
  ('reports', 'Reportes', true),
  ('goals', 'Metas', true),
  ('public_queue', 'QR, seguimiento y TV', true),
  ('appointments', 'Agenda con horario', false),
  ('notifications', 'Avisos por WhatsApp', false);

insert into public.plans (code, name, price_gs, sort) values
  ('starter', 'Inicial Walk-in', 99000, 1),
  ('pro', 'Pro Completo', 199000, 2),
  ('multi', 'Multi-sucursal', 499000, 3);

insert into public.plan_limits (plan_code, key, value) values
  ('starter', 'max_branches', 1), ('starter', 'max_staff', 3),
  ('pro', 'max_branches', 1), ('pro', 'max_staff', 10),
  ('multi', 'max_branches', 5), ('multi', 'max_staff', null),
  ('starter', 'max_active_tickets_per_branch', null),
  ('pro', 'max_active_tickets_per_branch', null),
  ('multi', 'max_active_tickets_per_branch', null);

-- ---------------------------------------------------------------------------
-- Puerta única de acceso (nunca `if plan = ...`)
-- ---------------------------------------------------------------------------

-- Estado efectivo: una prueba vencida cuenta como 'expired' aunque el cron todavía no corrió.
create function public.subscription_status(_org uuid) returns public.subscription_status
language sql stable security definer set search_path = '' as $$
  select case
    when s.status = 'trialing' and s.trial_ends_at <= now() then 'expired'::public.subscription_status
    else s.status
  end
  from public.subscriptions s where s.org_id = _org;
$$;

-- Core: siempre (salvo cancelado). Add-ons: en prueba, o si están activados para el negocio.
create function public.has_module(_org uuid, _code text) returns boolean
language sql stable security definer set search_path = '' as $$
  select case
    when st is null or st = 'canceled' then false
    when (select is_core from public.modules where code = _code) then true
    when st = 'trialing' then true
    else exists (
      select 1 from public.org_modules
      where org_id = _org and module_code = _code and enabled
    )
  end
  from (select public.subscription_status(_org) as st) x;
$$;

-- Límite efectivo: override del negocio > plan elegido. En prueba (sin plan): límites de 'multi'.
-- null = ilimitado. Si la clave no existe en ningún lado: 0 (cerrado por defecto).
create function public.org_limit(_org uuid, _key text) returns int
language plpgsql stable security definer set search_path = '' as $$
declare
  _value int;
  _plan text;
begin
  select o.value into _value from public.org_limit_overrides o where o.org_id = _org and o.key = _key;
  if found then
    return _value;
  end if;

  select coalesce(s.plan_code, 'multi') into _plan from public.subscriptions s where s.org_id = _org;
  select l.value into _value from public.plan_limits l where l.plan_code = _plan and l.key = _key;
  if found then
    return _value;
  end if;

  return 0;
end;
$$;

-- ¿Puede escribir? En 'expired' y 'canceled' el negocio queda en solo lectura.
create function public.org_can_write(_org uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(public.subscription_status(_org) in ('trialing', 'active'), false);
$$;

-- Lo que la app necesita para decidir qué mostrar (src/modules/platform/entitlements).
create function public.get_entitlements(_org uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_member(_org) then
    raise exception 'No sos miembro de este negocio' using errcode = '42501';
  end if;

  return jsonb_build_object(
    'status', public.subscription_status(_org),
    'plan_code', (select plan_code from public.subscriptions where org_id = _org),
    'trial_ends_at', (select trial_ends_at from public.subscriptions where org_id = _org),
    'modules', (
      select coalesce(jsonb_agg(m.code order by m.code), '[]'::jsonb)
      from public.modules m where public.has_module(_org, m.code)
    ),
    'limits', (
      select jsonb_object_agg(k, public.org_limit(_org, k))
      from unnest(array['max_branches', 'max_staff', 'max_active_tickets_per_branch']) as k
    )
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------
alter table public.modules enable row level security;
alter table public.plans enable row level security;
alter table public.plan_modules enable row level security;
alter table public.plan_limits enable row level security;
alter table public.subscriptions enable row level security;
alter table public.org_modules enable row level security;
alter table public.org_limit_overrides enable row level security;

create policy modules_select on public.modules for select to anon, authenticated using (true);
create policy plans_select on public.plans for select to anon, authenticated using (active);
create policy plan_modules_select on public.plan_modules for select to anon, authenticated using (true);
create policy plan_limits_select on public.plan_limits for select to anon, authenticated using (true);

-- Suscripción y módulos: los ven los miembros; se cambian solo desde el backoffice (clave secreta).
create policy subscriptions_select on public.subscriptions
  for select to authenticated using (public.is_member(org_id));
create policy org_modules_select on public.org_modules
  for select to authenticated using (public.is_member(org_id));
create policy org_limit_overrides_select on public.org_limit_overrides
  for select to authenticated using (public.has_role(org_id, array['owner']::public.member_role[]));

-- ---------------------------------------------------------------------------
-- Políticas de escritura de plataforma (requieren rol + cuenta habilitada para escribir)
-- ---------------------------------------------------------------------------
create policy organizations_update on public.organizations
  for update to authenticated
  using (public.has_role(id, array['owner']::public.member_role[]) and public.org_can_write(id))
  with check (public.has_role(id, array['owner']::public.member_role[]));

create policy branches_insert on public.branches
  for insert to authenticated
  with check (public.has_role(org_id, array['owner']::public.member_role[]) and public.org_can_write(org_id));
create policy branches_update on public.branches
  for update to authenticated
  using (public.has_role(org_id, array['owner']::public.member_role[]) and public.org_can_write(org_id))
  with check (public.has_role(org_id, array['owner']::public.member_role[]));

create policy memberships_insert on public.memberships
  for insert to authenticated
  with check (public.has_role(org_id, array['owner']::public.member_role[]) and public.org_can_write(org_id));
create policy memberships_update on public.memberships
  for update to authenticated
  using (public.has_role(org_id, array['owner']::public.member_role[]) and public.org_can_write(org_id))
  with check (public.has_role(org_id, array['owner']::public.member_role[]));
create policy memberships_delete on public.memberships
  for delete to authenticated
  using (public.has_role(org_id, array['owner']::public.member_role[]) and public.org_can_write(org_id));

create policy staff_insert on public.staff
  for insert to authenticated
  with check (public.has_role(org_id, array['owner', 'manager']::public.member_role[]) and public.org_can_write(org_id));
create policy staff_update on public.staff
  for update to authenticated
  using (public.has_role(org_id, array['owner', 'manager']::public.member_role[]) and public.org_can_write(org_id))
  with check (public.has_role(org_id, array['owner', 'manager']::public.member_role[]));

create policy org_settings_update on public.org_settings
  for update to authenticated
  using (public.has_role(org_id, array['owner', 'manager']::public.member_role[]) and public.org_can_write(org_id))
  with check (public.has_role(org_id, array['owner', 'manager']::public.member_role[]));

-- Sin borrado real de sucursales ni equipo: se desactivan (active = false).
revoke delete on public.branches, public.staff, public.organizations, public.org_settings from anon, authenticated;
revoke all on public.subscriptions, public.org_modules, public.org_limit_overrides from anon;
revoke insert, update, delete on public.subscriptions, public.org_modules, public.org_limit_overrides,
  public.modules, public.plans, public.plan_modules, public.plan_limits from anon, authenticated;

-- ---------------------------------------------------------------------------
-- Topes de límites (el backend valida; la UI solo avisa)
-- ---------------------------------------------------------------------------
create function private.enforce_branch_limit() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  _max int := public.org_limit(new.org_id, 'max_branches');
begin
  if new.active and _max is not null and (
    select count(*) from public.branches
    where org_id = new.org_id and active and id <> new.id
  ) >= _max then
    raise exception 'Tu plan permite hasta % sucursal(es)', _max using errcode = 'P0001', hint = 'limit:max_branches';
  end if;
  return new;
end;
$$;

create trigger branches_enforce_limit
  before insert or update of active on public.branches
  for each row execute function private.enforce_branch_limit();

create function private.enforce_staff_limit() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  _max int := public.org_limit(new.org_id, 'max_staff');
begin
  if new.active and _max is not null and (
    select count(*) from public.staff
    where org_id = new.org_id and active and id <> new.id
  ) >= _max then
    raise exception 'Tu plan permite hasta % barbero(s)', _max using errcode = 'P0001', hint = 'limit:max_staff';
  end if;
  return new;
end;
$$;

create trigger staff_enforce_limit
  before insert or update of active on public.staff
  for each row execute function private.enforce_staff_limit();

-- No se puede dejar un negocio sin dueño.
create function private.keep_one_owner() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if old.role = 'owner' and (tg_op = 'DELETE' or new.role <> 'owner') and not exists (
    select 1 from public.memberships
    where org_id = old.org_id and role = 'owner' and id <> old.id
  ) and exists (select 1 from public.organizations where id = old.org_id) then
    raise exception 'El negocio necesita al menos un dueño' using errcode = 'P0001';
  end if;
  return coalesce(new, old);
end;
$$;

create trigger memberships_keep_one_owner
  before update of role or delete on public.memberships
  for each row execute function private.keep_one_owner();

-- ---------------------------------------------------------------------------
-- RPC: crear negocio (onboarding). Transaccional: org + sucursal + dueño + ajustes + prueba 10 días.
-- ---------------------------------------------------------------------------
create function public.create_organization(_name text, _slug text, _branch_name text default 'Casa Central')
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  _uid uuid := auth.uid();
  _org uuid;
  _branch uuid;
begin
  if _uid is null then
    raise exception 'Tenés que iniciar sesión' using errcode = '42501';
  end if;

  -- Freno de abuso: hasta 5 negocios propios por usuario.
  if (select count(*) from public.memberships where user_id = _uid and role = 'owner') >= 5 then
    raise exception 'Llegaste al máximo de negocios por cuenta' using errcode = 'P0001';
  end if;

  if exists (select 1 from public.organizations where slug = lower(trim(_slug))) then
    raise exception 'Esa dirección ya está en uso' using errcode = '23505', hint = 'slug_taken';
  end if;

  insert into public.organizations (name, slug)
  values (trim(_name), lower(trim(_slug)))
  returning id into _org;

  insert into public.subscriptions (org_id, status, trial_ends_at)
  values (_org, 'trialing', now() + interval '10 days');

  insert into public.branches (org_id, name) values (_org, trim(_branch_name)) returning id into _branch;
  insert into public.memberships (org_id, user_id, role) values (_org, _uid, 'owner');
  insert into public.org_settings (org_id) values (_org);

  perform private.audit(_org, 'organization.created', 'organizations', _org);
  perform private.emit_event(_org, 'org.created', jsonb_build_object('org_id', _org, 'branch_id', _branch));

  return jsonb_build_object('org_id', _org, 'branch_id', _branch);
end;
$$;

revoke all on function public.create_organization(text, text, text) from public, anon;
grant execute on function public.create_organization(text, text, text) to authenticated;
revoke all on function public.get_entitlements(uuid) from public, anon;
grant execute on function public.get_entitlements(uuid) to authenticated;
