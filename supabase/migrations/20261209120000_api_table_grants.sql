-- Permisos de tabla para la API (anon / authenticated), explícitos.
--
-- Los proyectos de Supabase nuevos ya no dan SELECT/INSERT/UPDATE/DELETE automáticamente a
-- anon y authenticated sobre las tablas que crea `postgres` (privilegios por defecto solo
-- TRUNCATE/REFERENCES/TRIGGER). La base local sí los da, y las migraciones contaban con eso:
-- en la nube ninguna tabla se podía leer ("permission denied for table plans").
--
-- Esta migración deja la nube igual que la base local (donde corren los tests pgTAP):
-- mismos permisos por tabla. Quién ve qué fila lo sigue decidiendo RLS (todas las tablas la
-- tienen). Los permisos por columna (visits, branches, organizations, platform_payments) ya
-- están en sus migraciones y no se tocan. En local no cambia nada.

grant SELECT on public.audit_log to anon;
grant SELECT on public.audit_log to authenticated;
grant SELECT on public.branches to anon;
grant SELECT on public.branches to authenticated;
grant DELETE, INSERT, SELECT, UPDATE on public.cash_handovers to anon;
grant DELETE, INSERT, SELECT, UPDATE on public.cash_handovers to authenticated;
grant SELECT on public.cash_movements to anon;
grant SELECT on public.cash_movements to authenticated;
grant SELECT on public.cash_sessions to anon;
grant SELECT on public.cash_sessions to authenticated;
grant SELECT on public.customers to anon;
grant SELECT on public.customers to authenticated;
grant DELETE, INSERT, SELECT, UPDATE on public.goals to anon;
grant DELETE, INSERT, SELECT, UPDATE on public.goals to authenticated;
grant SELECT on public.invitations to anon;
grant SELECT on public.invitations to authenticated;
grant SELECT on public.memberships to anon;
grant SELECT on public.memberships to authenticated;
grant SELECT on public.modules to anon;
grant SELECT on public.modules to authenticated;
grant SELECT on public.org_limit_overrides to authenticated;
grant SELECT on public.org_modules to authenticated;
grant INSERT, SELECT, UPDATE on public.org_settings to anon;
grant INSERT, SELECT, UPDATE on public.org_settings to authenticated;
grant INSERT, SELECT on public.organizations to anon;
grant INSERT, SELECT on public.organizations to authenticated;
grant SELECT on public.payments to anon;
grant SELECT on public.payments to authenticated;
grant SELECT on public.plan_limits to anon;
grant SELECT on public.plan_limits to authenticated;
grant SELECT on public.plan_modules to anon;
grant SELECT on public.plan_modules to authenticated;
grant SELECT on public.plans to anon;
grant SELECT on public.plans to authenticated;
grant INSERT, SELECT, UPDATE on public.products to anon;
grant INSERT, SELECT, UPDATE on public.products to authenticated;
grant SELECT on public.sale_items to anon;
grant SELECT on public.sale_items to authenticated;
grant SELECT on public.sales to anon;
grant SELECT on public.sales to authenticated;
grant INSERT, SELECT, UPDATE on public.services to anon;
grant INSERT, SELECT, UPDATE on public.services to authenticated;
grant INSERT, SELECT, UPDATE on public.staff to anon;
grant INSERT, SELECT, UPDATE on public.staff to authenticated;
grant SELECT on public.stock_levels to anon;
grant SELECT on public.stock_levels to authenticated;
grant SELECT on public.stock_movements to anon;
grant SELECT on public.stock_movements to authenticated;
grant SELECT on public.subscriptions to authenticated;
grant SELECT on public.visit_items to anon;
grant SELECT on public.visit_items to authenticated;
grant SELECT on public.visits to anon;

-- Secuencias (ids de audit_log, domain_events, stock_movements).
grant usage, select, update on all sequences in schema public to anon, authenticated;

-- Tablas, secuencias y funciones nuevas: mismos permisos por defecto que la base local.
-- (Las funciones sensibles revocan EXECUTE explícitamente en su migración.)
alter default privileges for role postgres in schema public
  grant select, insert, update, delete on tables to anon, authenticated;
alter default privileges for role postgres in schema public
  grant usage, select, update on sequences to anon, authenticated;
alter default privileges for role postgres in schema public
  grant execute on functions to anon, authenticated;
