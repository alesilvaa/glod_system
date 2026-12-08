-- Perfil del encargado (plan 07/12/2026, entrega 6): opera el local, no el negocio.
-- Sigue pudiendo: fila, cobro, caja (y anular), clientes, ventas, stock y equipo (sin comisiones),
-- y el resumen DEL DÍA de sus sucursales.
-- Pasa a ser solo del dueño: reportes de semana/mes y consolidado, exportar, metas, precios del
-- catálogo (servicios y productos), comisiones del equipo y la configuración del negocio.

-- ---------------------------------------------------------------------------
-- Reportes: el encargado ve solo el día de una sucursal.
-- La función de siempre pasa a private y la pública agrega el control.
-- ---------------------------------------------------------------------------
alter function public.report_summary(uuid, uuid, public.goal_period, date) set schema private;
revoke all on function private.report_summary(uuid, uuid, public.goal_period, date) from public, anon, authenticated;

create function public.report_summary(_org uuid, _branch uuid, _period public.goal_period, _ref date default null)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if (_period <> 'day' or _branch is null) and not public.has_role(_org, array['owner']::public.member_role[]) then
    raise exception 'Los reportes de semana, mes y todas las sucursales los ve el dueño' using errcode = '42501', hint = 'owner_only';
  end if;
  return private.report_summary(_org, _branch, _period, _ref);
end;
$$;
revoke all on function public.report_summary(uuid, uuid, public.goal_period, date) from public, anon;
grant execute on function public.report_summary(uuid, uuid, public.goal_period, date) to authenticated;

alter function public.export_sales(uuid, uuid, public.goal_period, date) set schema private;
revoke all on function private.export_sales(uuid, uuid, public.goal_period, date) from public, anon, authenticated;

create function public.export_sales(_org uuid, _branch uuid, _period public.goal_period, _ref date default null)
returns table (
  fecha date, hora text, sucursal text, turno int, estado text, items text, barberos text,
  efectivo bigint, transferencia bigint, qr bigint, tarjeta bigint, total bigint
)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.has_role(_org, array['owner']::public.member_role[]) then
    raise exception 'Solo el dueño exporta las ventas' using errcode = '42501';
  end if;
  return query select * from private.export_sales(_org, _branch, _period, _ref);
end;
$$;
revoke all on function public.export_sales(uuid, uuid, public.goal_period, date) from public, anon;
grant execute on function public.export_sales(uuid, uuid, public.goal_period, date) to authenticated;

-- ---------------------------------------------------------------------------
-- Precios del catálogo: solo el dueño (el stock sigue por adjust_stock, también del encargado).
-- ---------------------------------------------------------------------------
drop policy services_insert on public.services;
drop policy services_update on public.services;
drop policy products_insert on public.products;
drop policy products_update on public.products;
create policy services_insert on public.services
  for insert to authenticated
  with check (public.has_role(org_id, array['owner']::public.member_role[]) and public.org_can_write(org_id));
create policy services_update on public.services
  for update to authenticated
  using (public.has_role(org_id, array['owner']::public.member_role[]) and public.org_can_write(org_id))
  with check (public.has_role(org_id, array['owner']::public.member_role[]));
create policy products_insert on public.products
  for insert to authenticated
  with check (public.has_role(org_id, array['owner']::public.member_role[]) and public.org_can_write(org_id));
create policy products_update on public.products
  for update to authenticated
  using (public.has_role(org_id, array['owner']::public.member_role[]) and public.org_can_write(org_id))
  with check (public.has_role(org_id, array['owner']::public.member_role[]));

-- ---------------------------------------------------------------------------
-- Metas y configuración del negocio: solo el dueño.
-- ---------------------------------------------------------------------------
drop policy goals_insert on public.goals;
drop policy goals_update on public.goals;
drop policy goals_delete on public.goals;
create policy goals_insert on public.goals for insert to authenticated
  with check (public.has_role(org_id, array['owner']::public.member_role[])
              and public.org_can_write(org_id) and public.has_module(org_id, 'goals'));
create policy goals_update on public.goals for update to authenticated
  using (public.has_role(org_id, array['owner']::public.member_role[])
         and public.org_can_write(org_id) and public.has_module(org_id, 'goals'))
  with check (public.has_role(org_id, array['owner']::public.member_role[]));
create policy goals_delete on public.goals for delete to authenticated
  using (public.has_role(org_id, array['owner']::public.member_role[]) and public.org_can_write(org_id));

drop policy org_settings_update on public.org_settings;
create policy org_settings_update on public.org_settings
  for update to authenticated
  using (public.has_role(org_id, array['owner']::public.member_role[]) and public.org_can_write(org_id))
  with check (public.has_role(org_id, array['owner']::public.member_role[]));

-- ---------------------------------------------------------------------------
-- Equipo: el encargado agrega y edita barberos (sillón, foto, estado), pero no toca comisiones.
-- ---------------------------------------------------------------------------
create function private.guard_staff_commission() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  -- Sin usuario (migraciones, backoffice, funciones internas) no se controla.
  if auth.uid() is null or public.has_role(new.org_id, array['owner']::public.member_role[]) then
    return new;
  end if;
  if tg_op = 'INSERT' and new.default_commission_pct <> 0 then
    raise exception 'La comisión del barbero la define el dueño' using errcode = '42501';
  end if;
  if tg_op = 'UPDATE' and new.default_commission_pct is distinct from old.default_commission_pct then
    raise exception 'La comisión del barbero la define el dueño' using errcode = '42501';
  end if;
  return new;
end;
$$;
create trigger staff_guard_commission before insert or update on public.staff
  for each row execute function private.guard_staff_commission();
