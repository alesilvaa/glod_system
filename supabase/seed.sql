-- Datos de ejemplo SOLO para desarrollo local (`supabase db reset`). Nunca correr en producción.
--
-- Usuarios de prueba (todos con la contraseña: glod-demo-1234)
--   dueno@gus.test      owner      Gus Peluquería (2 sucursales)
--   encargado@gus.test  manager    Gus Peluquería
--   cajero@gus.test     reception  Gus Peluquería · solo Casa Central
--   gustavo@gus.test    barber     Gus Peluquería · Casa Central, Sillón 1
--   andres@gus.test     barber     Gus Peluquería · Casa Central, Sillón 2
--   otro@otra.test      owner      Otra Barbería (para probar aislamiento)
--   admin@glod.test     backoffice (equipo de Glød)

-- ---------------------------------------------------------------------------
-- Usuarios de Auth
-- ---------------------------------------------------------------------------
insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, email_change, email_change_token_new, recovery_token
)
select
  '00000000-0000-0000-0000-000000000000', u.id, 'authenticated', 'authenticated', u.email,
  extensions.crypt('glod-demo-1234', extensions.gen_salt('bf')), now(),
  '{"provider":"email","providers":["email"]}', jsonb_build_object('full_name', u.full_name), now(), now(),
  '', '', '', ''
from (values
  ('a0000000-0000-0000-0000-000000000001'::uuid, 'dueno@gus.test', 'Gus Benítez'),
  ('a0000000-0000-0000-0000-000000000002'::uuid, 'encargado@gus.test', 'Marta Encargada'),
  ('a0000000-0000-0000-0000-000000000003'::uuid, 'cajero@gus.test', 'Lucía Cajera'),
  ('a0000000-0000-0000-0000-000000000004'::uuid, 'gustavo@gus.test', 'Gustavo'),
  ('a0000000-0000-0000-0000-000000000005'::uuid, 'andres@gus.test', 'Andrés'),
  ('b0000000-0000-0000-0000-000000000001'::uuid, 'otro@otra.test', 'Otro Dueño')
) as u (id, email, full_name);

insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
select gen_random_uuid(), u.id, u.id::text,
  jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true),
  'email', now(), now(), now()
from auth.users u
where u.email like '%.test';

-- ---------------------------------------------------------------------------
-- Gus Peluquería: en prueba (quedan 7 días), dos sucursales
-- ---------------------------------------------------------------------------
insert into public.organizations (id, name, slug) values
  ('10000000-0000-0000-0000-000000000001', 'Gus Peluquería', 'gus-peluqueria');

insert into public.subscriptions (org_id, status, trial_ends_at) values
  ('10000000-0000-0000-0000-000000000001', 'trialing', now() + interval '7 days');

insert into public.org_settings (org_id) values ('10000000-0000-0000-0000-000000000001');
-- En prueba los límites son los del Inicial (1 sucursal, 3 barberos); a Gus el equipo de Glød
-- le habilitó más para probar 2 sucursales (como se haría desde el backoffice).
insert into public.org_limit_overrides (org_id, key, value) values
  ('10000000-0000-0000-0000-000000000001', 'max_branches', 2),
  ('10000000-0000-0000-0000-000000000001', 'max_staff', 10);
update public.organizations set contact_phone = '595981000111' where id = '10000000-0000-0000-0000-000000000001';

insert into public.branches (id, org_id, name, address, display_token) values
  ('11000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 'Casa Central', 'Av. España 1234, Asunción', 'demo-tv-casa-central'),
  ('11000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000001', 'Lambaré', 'Av. Cacique Lambaré 567', 'demo-tv-lambare');

insert into public.memberships (org_id, user_id, role, branch_ids) values
  ('10000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', 'owner', null),
  ('10000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000002', 'manager', null),
  ('10000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000003', 'reception', array['11000000-0000-0000-0000-000000000001'::uuid]),
  ('10000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000004', 'barber', array['11000000-0000-0000-0000-000000000001'::uuid]),
  ('10000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000005', 'barber', array['11000000-0000-0000-0000-000000000001'::uuid]);

insert into public.staff (org_id, branch_id, user_id, display_name, chair_label, status, default_commission_pct) values
  ('10000000-0000-0000-0000-000000000001', '11000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000004', 'Gustavo', 'Sillón 1', 'available', 40),
  ('10000000-0000-0000-0000-000000000001', '11000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000005', 'Andrés', 'Sillón 2', 'available', 40),
  ('10000000-0000-0000-0000-000000000001', '11000000-0000-0000-0000-000000000001', null, 'Ragnar', 'Sillón 3', 'break', 35),
  ('10000000-0000-0000-0000-000000000001', '11000000-0000-0000-0000-000000000002', null, 'Lucas', 'Sillón 1', 'available', 40);

-- ---------------------------------------------------------------------------
-- Otra Barbería: plan Inicial activo, una sucursal
-- ---------------------------------------------------------------------------
insert into public.organizations (id, name, slug) values
  ('20000000-0000-0000-0000-000000000001', 'Otra Barbería', 'otra-barberia');

insert into public.subscriptions (org_id, plan_code, status, current_period_end) values
  ('20000000-0000-0000-0000-000000000001', 'starter', 'active', now() + interval '30 days');

insert into public.org_settings (org_id) values ('20000000-0000-0000-0000-000000000001');

insert into public.branches (id, org_id, name, display_token) values
  ('21000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', 'Centro', 'demo-tv-otra-centro');

insert into public.memberships (org_id, user_id, role) values
  ('20000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000001', 'owner');

-- Plan Inicial (tope 3 barberos): ya está lleno, para probar el límite.
insert into public.staff (org_id, branch_id, display_name, chair_label) values
  ('20000000-0000-0000-0000-000000000001', '21000000-0000-0000-0000-000000000001', 'Pedro', 'Sillón 1'),
  ('20000000-0000-0000-0000-000000000001', '21000000-0000-0000-0000-000000000001', 'Juan', 'Sillón 2'),
  ('20000000-0000-0000-0000-000000000001', '21000000-0000-0000-0000-000000000001', 'Mario', 'Sillón 3');

insert into public.services (org_id, name, price_gs, duration_min, sort) values
  ('20000000-0000-0000-0000-000000000001', 'Corte', 40000, 30, 1),
  ('20000000-0000-0000-0000-000000000001', 'Barba', 25000, 20, 2);

-- ---------------------------------------------------------------------------
-- Catálogo de Gus Peluquería (precios del diseño)
-- ---------------------------------------------------------------------------
insert into public.services (org_id, name, price_gs, duration_min, sort) values
  ('10000000-0000-0000-0000-000000000001', 'Corte clásico', 50000, 30, 1),
  ('10000000-0000-0000-0000-000000000001', 'Barba completa', 30000, 20, 2),
  ('10000000-0000-0000-0000-000000000001', 'Corte + barba', 70000, 45, 3),
  ('10000000-0000-0000-0000-000000000001', 'Perfilado de ceja', 15000, 10, 4),
  ('10000000-0000-0000-0000-000000000001', 'Corte niño', 35000, 25, 5);

insert into public.products (id, org_id, name, price_gs, cost_gs, min_stock, sort) values
  ('12000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 'Pomada mate', 45000, 25000, 3, 1),
  ('12000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000001', 'Aceite para barba', 55000, 30000, 2, 2),
  ('12000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000001', 'Cera fijadora', 40000, 22000, 3, 3);

insert into public.stock_levels (org_id, branch_id, product_id, qty) values
  ('10000000-0000-0000-0000-000000000001', '11000000-0000-0000-0000-000000000001', '12000000-0000-0000-0000-000000000001', 12),
  ('10000000-0000-0000-0000-000000000001', '11000000-0000-0000-0000-000000000001', '12000000-0000-0000-0000-000000000002', 2),
  ('10000000-0000-0000-0000-000000000001', '11000000-0000-0000-0000-000000000001', '12000000-0000-0000-0000-000000000003', 7),
  ('10000000-0000-0000-0000-000000000001', '11000000-0000-0000-0000-000000000002', '12000000-0000-0000-0000-000000000001', 4);

-- ---------------------------------------------------------------------------
-- Equipo de Glød (backoffice). Contraseña: glod-demo-1234
--   admin@glod.test   administrador de la plataforma (no es miembro de ningún negocio)
-- ---------------------------------------------------------------------------
insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at, confirmation_token, email_change, email_change_token_new, recovery_token)
values ('00000000-0000-0000-0000-000000000000', 'c0000000-0000-0000-0000-000000000001', 'authenticated', 'authenticated',
  'admin@glod.test', extensions.crypt('glod-demo-1234', extensions.gen_salt('bf')), now(),
  '{"provider":"email","providers":["email"]}', '{"full_name":"Equipo Glød"}', now(), now(), '', '', '', '');
insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
values (gen_random_uuid(), 'c0000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000001',
  '{"sub":"c0000000-0000-0000-0000-000000000001","email":"admin@glod.test","email_verified":true}', 'email', now(), now(), now());
insert into public.platform_admins (user_id) values ('c0000000-0000-0000-0000-000000000001');
