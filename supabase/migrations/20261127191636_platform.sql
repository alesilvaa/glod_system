-- Rebanada 1 · Plataforma: negocios, sucursales, miembros, equipo, ajustes, auditoría y outbox.
-- Reglas: toda tabla de negocio lleva org_id + RLS (docs/architecture.md §2).
-- Las políticas de ESCRITURA de estas tablas están en la migración de entitlements,
-- porque dependen de org_can_write() (estado de la suscripción).

-- Esquema privado: funciones internas que no se exponen por la API.
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Tipos
-- ---------------------------------------------------------------------------
create type public.member_role as enum ('owner', 'manager', 'reception', 'barber');
create type public.staff_status as enum ('available', 'busy', 'break', 'off');

-- ---------------------------------------------------------------------------
-- Tablas
-- ---------------------------------------------------------------------------
create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 2 and 80),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug) between 3 and 48),
  timezone text not null default 'America/Asuncion',
  currency text not null default 'PYG' check (currency = 'PYG'),
  created_at timestamptz not null default now()
);

create table public.branches (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id) on delete cascade,
  name text not null check (length(trim(name)) between 2 and 80),
  address text,
  -- Token de la pantalla TV: aleatorio, no adivinable, revocable (se regenera).
  display_token text not null unique default encode(extensions.gen_random_bytes(24), 'hex'),
  qr_checkin_enabled boolean not null default true,
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create index branches_org_id_idx on public.branches (org_id);

create table public.memberships (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role public.member_role not null,
  -- null = todas las sucursales del negocio.
  branch_ids uuid[],
  created_at timestamptz not null default now(),
  unique (user_id, org_id)
);
create index memberships_org_id_idx on public.memberships (org_id);

create table public.staff (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id) on delete cascade,
  branch_id uuid not null references public.branches (id),
  -- Un barbero puede no tener login (lo maneja recepción).
  user_id uuid references auth.users (id) on delete set null,
  display_name text not null check (length(trim(display_name)) between 1 and 40),
  photo_url text,
  chair_label text,
  status public.staff_status not null default 'available',
  default_commission_pct numeric(5, 2) not null default 0 check (default_commission_pct between 0 and 100),
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create index staff_org_id_idx on public.staff (org_id);
create index staff_branch_id_idx on public.staff (branch_id);
create index staff_user_id_idx on public.staff (user_id);

create table public.org_settings (
  org_id uuid primary key references public.organizations (id) on delete cascade,
  barber_can_charge boolean not null default false,
  ticket_footer text,
  max_active_tickets_per_phone int not null default 1 check (max_active_tickets_per_phone between 1 and 10),
  updated_at timestamptz not null default now()
);

-- Solo inserción, y solo desde funciones del servidor (private.audit). Sin datos personales.
create table public.audit_log (
  id bigint generated always as identity primary key,
  org_id uuid not null references public.organizations (id) on delete cascade,
  actor_id uuid default auth.uid(),
  action text not null,
  entity text not null,
  entity_id uuid,
  diff jsonb,
  created_at timestamptz not null default now()
);
create index audit_log_org_id_created_idx on public.audit_log (org_id, created_at desc);

-- Outbox de eventos de dominio (docs/architecture.md §6). Sin acceso desde clientes.
create table public.domain_events (
  id bigint generated always as identity primary key,
  org_id uuid not null references public.organizations (id) on delete cascade,
  name text not null,
  payload jsonb not null default '{}',
  created_at timestamptz not null default now(),
  processed_at timestamptz,
  attempts int not null default 0
);
create index domain_events_pending_idx on public.domain_events (created_at) where processed_at is null;

-- ---------------------------------------------------------------------------
-- Helpers de acceso (security definer, search_path vacío)
-- ---------------------------------------------------------------------------
create function public.is_member(_org uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.memberships
    where org_id = _org and user_id = (select auth.uid())
  );
$$;

create function public.member_role(_org uuid) returns public.member_role
language sql stable security definer set search_path = '' as $$
  select role from public.memberships
  where org_id = _org and user_id = (select auth.uid());
$$;

create function public.has_role(_org uuid, _roles public.member_role[]) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.memberships
    where org_id = _org and user_id = (select auth.uid()) and role = any (_roles)
  );
$$;

-- ¿El usuario puede operar en esta sucursal? (owner/manager: todas; el resto: según branch_ids)
create function public.can_access_branch(_branch uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.branches b
    join public.memberships m on m.org_id = b.org_id and m.user_id = (select auth.uid())
    where b.id = _branch
      and (m.role in ('owner', 'manager') or m.branch_ids is null or b.id = any (m.branch_ids))
  );
$$;

-- Escritura de auditoría y eventos: solo desde otras funciones del servidor.
create function private.audit(_org uuid, _action text, _entity text, _entity_id uuid, _diff jsonb default null)
returns void language sql security definer set search_path = '' as $$
  insert into public.audit_log (org_id, action, entity, entity_id, diff)
  values (_org, _action, _entity, _entity_id, _diff);
$$;

create function private.emit_event(_org uuid, _name text, _payload jsonb default '{}')
returns void language sql security definer set search_path = '' as $$
  insert into public.domain_events (org_id, name, payload) values (_org, _name, _payload);
$$;

revoke all on function private.audit(uuid, text, text, uuid, jsonb) from public, anon, authenticated;
revoke all on function private.emit_event(uuid, text, jsonb) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- RLS: lectura
-- ---------------------------------------------------------------------------
alter table public.organizations enable row level security;
alter table public.branches enable row level security;
alter table public.memberships enable row level security;
alter table public.staff enable row level security;
alter table public.org_settings enable row level security;
alter table public.audit_log enable row level security;
alter table public.domain_events enable row level security; -- sin políticas: nadie desde la API

create policy organizations_select on public.organizations
  for select to authenticated using (public.is_member(id));

create policy branches_select on public.branches
  for select to authenticated using (public.can_access_branch(id));

-- Cada miembro ve a sus compañeros del mismo negocio.
create policy memberships_select on public.memberships
  for select to authenticated using (public.is_member(org_id));

create policy staff_select on public.staff
  for select to authenticated using (public.is_member(org_id));

create policy org_settings_select on public.org_settings
  for select to authenticated using (public.is_member(org_id));

create policy audit_log_select on public.audit_log
  for select to authenticated using (public.has_role(org_id, array['owner', 'manager']::public.member_role[]));

-- La API no expone domain_events ni a anon ni a authenticated.
revoke all on public.domain_events from anon, authenticated;
revoke insert, update, delete on public.audit_log from anon, authenticated;
