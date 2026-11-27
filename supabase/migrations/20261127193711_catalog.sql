-- Rebanada 2 · Catálogo y equipo: servicios, productos, stock por sucursal y fotos de barberos.
-- Comisiones opcionales (decisión 27/11/2026): org_settings.commission_mode. Las columnas de %
-- existen siempre; la UI y los cálculos solo las usan si el modo no es 'none'.

-- ---------------------------------------------------------------------------
-- Modo de comisiones del negocio
-- ---------------------------------------------------------------------------
create type public.commission_mode as enum ('none', 'percentage');
alter table public.org_settings add column commission_mode public.commission_mode not null default 'none';

-- ---------------------------------------------------------------------------
-- Integridad entre negocios: una fila nunca apunta a la sucursal de otro negocio.
-- ---------------------------------------------------------------------------
alter table public.branches add constraint branches_id_org_uq unique (id, org_id);
-- Reemplaza la FK simple: así hay una sola relación staff→branches (y además exige el mismo negocio).
alter table public.staff drop constraint staff_branch_id_fkey;
alter table public.staff add constraint staff_branch_same_org
  foreign key (branch_id, org_id) references public.branches (id, org_id);

-- ---------------------------------------------------------------------------
-- updated_at automático
-- ---------------------------------------------------------------------------
create function private.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Servicios y productos
-- ---------------------------------------------------------------------------
create table public.services (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id) on delete cascade,
  name text not null check (length(trim(name)) between 2 and 60),
  price_gs bigint not null check (price_gs >= 0),
  duration_min int not null default 30 check (duration_min between 5 and 480),
  -- null = usa el % del barbero (solo si el negocio usa comisiones)
  commission_pct numeric(5, 2) check (commission_pct between 0 and 100),
  active boolean not null default true,
  sort int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index services_org_name_uq on public.services (org_id, lower(name));
create index services_org_id_idx on public.services (org_id, sort);

create table public.products (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id) on delete cascade,
  name text not null check (length(trim(name)) between 2 and 60),
  price_gs bigint not null check (price_gs >= 0),
  cost_gs bigint not null default 0 check (cost_gs >= 0),
  commission_pct numeric(5, 2) check (commission_pct between 0 and 100),
  track_stock boolean not null default true,
  min_stock int not null default 0 check (min_stock >= 0),
  active boolean not null default true,
  sort int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.products add constraint products_id_org_uq unique (id, org_id);
create unique index products_org_name_uq on public.products (org_id, lower(name));
create index products_org_id_idx on public.products (org_id, sort);

create trigger services_touch before update on public.services
  for each row execute function private.touch_updated_at();
create trigger products_touch before update on public.products
  for each row execute function private.touch_updated_at();

-- ---------------------------------------------------------------------------
-- Stock por sucursal (solo se modifica por RPC) y movimientos inmutables
-- ---------------------------------------------------------------------------
create table public.stock_levels (
  org_id uuid not null references public.organizations (id) on delete cascade,
  branch_id uuid not null,
  product_id uuid not null,
  qty int not null default 0 check (qty >= 0),
  updated_at timestamptz not null default now(),
  primary key (branch_id, product_id),
  foreign key (branch_id, org_id) references public.branches (id, org_id),
  foreign key (product_id, org_id) references public.products (id, org_id)
);
create index stock_levels_org_id_idx on public.stock_levels (org_id);

create type public.stock_reason as enum ('purchase', 'adjust', 'sale', 'void');

create table public.stock_movements (
  id bigint generated always as identity primary key,
  org_id uuid not null references public.organizations (id) on delete cascade,
  branch_id uuid not null,
  product_id uuid not null,
  qty_delta int not null check (qty_delta <> 0),
  reason public.stock_reason not null,
  note text check (length(note) <= 200),
  ref_id uuid,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  foreign key (branch_id, org_id) references public.branches (id, org_id),
  foreign key (product_id, org_id) references public.products (id, org_id)
);
create index stock_movements_product_idx on public.stock_movements (branch_id, product_id, created_at desc);
create index stock_movements_org_id_idx on public.stock_movements (org_id);

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------
alter table public.services enable row level security;
alter table public.products enable row level security;
alter table public.stock_levels enable row level security;
alter table public.stock_movements enable row level security;

-- Lectura: todos los miembros (el barbero carga servicios en "Mi fila"; recepción cobra).
create policy services_select on public.services
  for select to authenticated using (public.is_member(org_id));
create policy products_select on public.products
  for select to authenticated using (public.is_member(org_id));

-- Escritura del catálogo: dueño y encargado.
create policy services_insert on public.services
  for insert to authenticated
  with check (public.has_role(org_id, array['owner', 'manager']::public.member_role[]) and public.org_can_write(org_id));
create policy services_update on public.services
  for update to authenticated
  using (public.has_role(org_id, array['owner', 'manager']::public.member_role[]) and public.org_can_write(org_id))
  with check (public.has_role(org_id, array['owner', 'manager']::public.member_role[]));
create policy products_insert on public.products
  for insert to authenticated
  with check (public.has_role(org_id, array['owner', 'manager']::public.member_role[]) and public.org_can_write(org_id));
create policy products_update on public.products
  for update to authenticated
  using (public.has_role(org_id, array['owner', 'manager']::public.member_role[]) and public.org_can_write(org_id))
  with check (public.has_role(org_id, array['owner', 'manager']::public.member_role[]));

-- Stock: se lee por sucursal accesible; se escribe solo con adjust_stock (y luego complete_sale).
create policy stock_levels_select on public.stock_levels
  for select to authenticated using (public.can_access_branch(branch_id));
create policy stock_movements_select on public.stock_movements
  for select to authenticated
  using (public.can_access_branch(branch_id)
         and public.has_role(org_id, array['owner', 'manager', 'reception']::public.member_role[]));

-- Sin borrado real: se desactiva (active = false). Stock: nada directo.
revoke delete on public.services, public.products from anon, authenticated;
revoke insert, update, delete on public.stock_levels, public.stock_movements from anon, authenticated;

-- ---------------------------------------------------------------------------
-- RPC: ajustar stock (ingreso de mercadería o corrección por conteo)
--   _kind = 'purchase' → suma _qty (> 0)
--   _kind = 'adjust'   → el stock pasa a ser _qty (conteo real, >= 0)
-- ---------------------------------------------------------------------------
create function public.adjust_stock(_branch uuid, _product uuid, _kind text, _qty int, _note text default null)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  _org uuid;
  _current int;
  _delta int;
  _reason public.stock_reason;
begin
  select org_id into _org from public.branches where id = _branch;
  if _org is null or not public.can_access_branch(_branch)
     or not public.has_role(_org, array['owner', 'manager']::public.member_role[]) then
    raise exception 'No tenés permiso para cambiar el stock' using errcode = '42501';
  end if;
  if not public.org_can_write(_org) then
    raise exception 'Tu cuenta está en solo lectura' using errcode = '42501';
  end if;
  if not exists (select 1 from public.products where id = _product and org_id = _org and track_stock) then
    raise exception 'Ese producto no lleva control de stock' using errcode = 'P0001';
  end if;

  -- Fila de stock bloqueada (crea en 0 si no existía).
  insert into public.stock_levels (org_id, branch_id, product_id, qty)
  values (_org, _branch, _product, 0)
  on conflict (branch_id, product_id) do nothing;
  select qty into _current from public.stock_levels
  where branch_id = _branch and product_id = _product for update;

  if _kind = 'purchase' then
    if _qty is null or _qty <= 0 then
      raise exception 'La cantidad tiene que ser mayor a cero' using errcode = 'P0001';
    end if;
    _delta := _qty;
    _reason := 'purchase';
  elsif _kind = 'adjust' then
    if _qty is null or _qty < 0 then
      raise exception 'El stock no puede ser negativo' using errcode = 'P0001';
    end if;
    _delta := _qty - _current;
    _reason := 'adjust';
  else
    raise exception 'Tipo de ajuste inválido' using errcode = 'P0001';
  end if;

  if _delta <> 0 then
    update public.stock_levels set qty = qty + _delta, updated_at = now()
    where branch_id = _branch and product_id = _product;
    insert into public.stock_movements (org_id, branch_id, product_id, qty_delta, reason, note)
    values (_org, _branch, _product, _delta, _reason, nullif(trim(_note), ''));
    perform private.audit(_org, 'stock.' || _kind, 'products', _product,
      jsonb_build_object('branch_id', _branch, 'from', _current, 'to', _current + _delta));
  end if;

  return jsonb_build_object('product_id', _product, 'branch_id', _branch, 'qty', _current + _delta);
end;
$$;

revoke all on function public.adjust_stock(uuid, uuid, text, int, text) from public, anon;
grant execute on function public.adjust_stock(uuid, uuid, text, int, text) to authenticated;

-- ---------------------------------------------------------------------------
-- Fotos de barberos (Storage). Ruta: <org_id>/<staff_id>-<timestamp>.<ext>
-- Lectura pública (se ven en la página del cliente y la TV); escritura: dueño y encargado.
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('staff-photos', 'staff-photos', true, 2 * 1024 * 1024, array['image/jpeg', 'image/png', 'image/webp']);

-- Negocio dueño de un archivo, según la primera carpeta de su ruta (null si no es un uuid).
create function public.storage_org(_name text) returns uuid
language plpgsql immutable set search_path = '' as $$
begin
  return (storage.foldername(_name))[1]::uuid;
exception when others then
  return null;
end;
$$;

create policy staff_photos_insert on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'staff-photos'
    and public.has_role(public.storage_org(name), array['owner', 'manager']::public.member_role[])
    and public.org_can_write(public.storage_org(name))
  );
create policy staff_photos_update on storage.objects
  for update to authenticated
  using (bucket_id = 'staff-photos'
         and public.has_role(public.storage_org(name), array['owner', 'manager']::public.member_role[]));
create policy staff_photos_delete on storage.objects
  for delete to authenticated
  using (bucket_id = 'staff-photos'
         and public.has_role(public.storage_org(name), array['owner', 'manager']::public.member_role[]));
