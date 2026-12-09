# Arquitectura

## 1. Decisiones (resumen)
| Decisión | Elegido | Por qué | Revisar cuando |
|---|---|---|---|
| Multi-tenancy | Una base, un esquema, `org_id` + RLS | Simple y barato a esta escala | Aparece un cliente que exige aislamiento dedicado |
| Cliente | PWA (una sola app, layouts por rol) | Un código para escritorio, tablet y celular; sin tiendas | Hace falta impresión térmica directa o presencia en stores (envolver con Capacitor) |
| Backend | Supabase (Postgres, Auth, RLS, Realtime, Cron) | RLS y auth casi de fábrica | Costos o límites; el SQL es Postgres estándar y portable |
| Lógica crítica | Funciones SQL (RPC) transaccionales | Atomicidad y reglas en un solo lugar | Se vuelve difícil de testear: mover a un servicio propio |
| Tiempo real | Polling 5 a 10 s, luego Realtime | Menos piezas al inicio | La fila se siente lenta |
| Módulos | Flags técnicos desde el día 1; planes cerrados + add-ons al vender | Evita fatiga de decisión | Datos de uso piden otro empaquetado |
| Eventos | Tabla outbox + worker | Sin colas externas | Volumen alto |
| Offline | No en el MVP (solo online con degradación) | Sincronizar bien es caro | Clientes lo piden con insistencia |
| Framework | Next.js 16 App Router, `cacheComponents` | Versión actual; sesión en `src/proxy.ts` | — |
| Supabase local | Supabase CLI (Homebrew) + Docker | `supabase start/db reset/test db` | — |

## 2. Multi-tenancy y RLS
- Toda tabla de negocio lleva `org_id`, **también las hijas** (`sale_items`, `payments`, `visit_items`, `stock_movements`...), desnormalizado, para que RLS sea simple y rápido.
- Helpers (con `search_path` fijo):
```sql
create function is_member(_org uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from memberships
                 where org_id = _org and user_id = (select auth.uid()));
$$;

create function member_role(_org uuid) returns text
language sql stable security definer set search_path = public as $$
  select role from memberships
  where org_id = _org and user_id = (select auth.uid());
$$;

-- política base
create policy tenant_isolation on sales
  for all using (is_member(org_id)) with check (is_member(org_id));

-- ejemplo por rol: el barbero solo ve sus ítems
create policy barber_own_items on sale_items for select using (
  is_member(org_id) and (
    member_role(org_id) in ('owner','manager','reception')
    or staff_id in (select id from staff where user_id = (select auth.uid()))
  )
);
```
- Índice obligatorio: `memberships (user_id, org_id)`.
- `security invoker` por defecto en RPC para que RLS aplique. `security definer` solo en helpers y en RPC públicas por token, siempre con `search_path` fijo.

### Roles y permisos
Roles en base: `owner` (Dueño), `manager` (Encargado), `reception` (Cajero / Mostrador), `barber` (Barbero).

| Acción | owner | manager | reception | barber |
|---|---|---|---|---|
| Ver fila y crear visitas | ✓ | ✓ | ✓ | ✓ (lectura de la fila) |
| Llamar / atender / finalizar | ✓ | ✓ | ✓ | ✓ (solo sus turnos) |
| Registrar una atención sin fila y cobrarla (`register_service`) | ✓ | ✓ | ✓ | solo lo suyo, si `barber_can_charge` |
| Cobrar y vender productos | ✓ | ✓ | ✓ | solo lo suyo, si `org_settings.barber_can_charge` (todos los planes, prendido por defecto) |
| Abrir y cerrar caja; compra de mercadería desde la caja | ✓ | ✓ | ✓ | ✗ |
| Recibir el efectivo que cobró un barbero | ✓ | ✓ | ✓ | ✗ |
| Anular venta o movimiento de caja | ✓ | ✓ | ✗ | ✗ |
| Resumen del día de su sucursal | ✓ | ✓ | ✗ | ✗ (ve solo lo suyo) |
| Reportes de semana/mes, consolidado, exportar, metas, comisiones | ✓ | ✗ | ✗ | ✗ |
| Stock (`adjust_stock`) y equipo (sin comisiones) | ✓ | ✓ | lectura | ✗ |
| Precios del catálogo (servicios y productos) y comisiones | ✓ | ✗ | lectura | ✗ |
| Configuración, usuarios, plan, módulos y facturación | ✓ | ✗ | ✗ | ✗ |

Decisión 07/12/2026: el encargado **opera el local, no el negocio**. Entra a la Fila; su menú es Atención,
Registros (resumen del día, clientes, ventas) y Local (stock y equipo). La base lo hace cumplir
(`20261208100000_manager_profile.sql`: reportes y exportar envueltos, políticas del catálogo, metas y ajustes
solo del dueño, trigger que impide cambiar comisiones).

### Pruebas de RLS (pgTAP, `supabase/tests/`)
Para cada tabla: un usuario de la org A no puede leer, insertar ni modificar filas de la org B; cada rol ve solo lo permitido. Un test falla el CI.

## 3. Dónde vive la lógica
- Lecturas y cambios simples: cliente Supabase + RLS.
- **Multi-tabla = RPC transaccional.** Lista inicial: `create_visit`, `call_next`, `start_visit`, `finish_visit`, `complete_sale`, `void_sale`, `open_cash`, `close_cash`, `adjust_stock`, `get_visit_status(token)`, `get_display_state(display_token)`.
- Toda RPC: valida rol y `org_id` con los helpers; escribe `audit_log` y `domain_events`; devuelve el objeto actualizado.
- Operaciones de dinero son **idempotentes**: `complete_sale` recibe un `client_request_id` (único por org) para evitar doble cobro por doble toque.
- En Next: Server Components leen con `src/lib/supabase/server.ts`; mutaciones vía Server Actions o TanStack Query que llaman RPC. Nunca `service_role` fuera de `src/lib/supabase/admin.ts` (marcado `server-only`).

## 4. Cola de turnos
**Numeración atómica** (reinicia por sucursal y por día, `America/Asuncion`):
```sql
insert into queue_counters (branch_id, service_date, last_no)
values (_branch, _date, 1)
on conflict (branch_id, service_date)
do update set last_no = queue_counters.last_no + 1
returning last_no;
```
**Estados de `visits`:**
| De | A | Quién |
|---|---|---|
| waiting | called | barbero / recepción (`call_next`) |
| called | in_service | barbero (`start_visit`) |
| in_service | pending_payment | barbero (`finish_visit`, con `visit_items`) |
| pending_payment | done | quien cobra (`complete_sale`) |
| waiting | cancelled | cliente (por token) o staff |
| called | no_show / waiting | staff (si no aparece, reubicar o descartar) |

**Asignación:** `requested_staff_id` nulo = "cualquiera". Para un barbero, `call_next` elige el primer ticket elegible en orden de llegada (FIFO): los que lo pidieron a él y los "cualquiera". Nunca saltea a quien pidió a otro barbero.

**Espera estimada:**
- Ticket "cualquiera": suma de duraciones promedio de los tickets por delante (de `visits` reales; si no hay datos, `services.duration_min`) dividida por la cantidad de barberos activos.
- Ticket que pidió un barbero: suma solo de los tickets por delante que ese barbero va a atender (los suyos + su parte de los "cualquiera"), sin dividir.
- Se muestra como rango ("aprox. 25 min").

## 5. Módulos y entitlements
- Tablas: `plans`, `modules`, `plan_modules`, `plan_limits`, `org_modules` (`source`: plan | addon | manual | trial), `subscriptions`.
- Una sola puerta de acceso, nunca `if (plan === ...)`:
  - SQL: `has_module(org, 'appointments')`, `org_limit(org, 'max_staff')`, usables en RLS y RPC.
  - TS: `can(entitlements, 'module:appointments')`, `limit(entitlements, 'max_staff')` (`src/modules/platform/entitlements`).
- Se valida en el backend; la UI solo oculta o muestra el estado "bloqueado".
- Bajar de plan bloquea el módulo, **no borra datos**.
- Core (todos los planes): fila, catálogo, cobro, caja, reporte del día, QR/TV. El resto va por plan según la tabla `plan_modules` (ver `docs/data-model.md` §Planes): cambiar qué trae cada plan es un dato, no código. En la UI lo que no está en el plan se ve con candado "Disponible en Pro/Multi" (`LockedFeature`, `LockBadge`).

## 6. Eventos (outbox)
- `domain_events(id, org_id, name, payload, created_at, processed_at, attempts)`. Un worker (Edge Function con cron) procesa y llama a los handlers de los módulos extra.
- Eventos: `visit.created`, `visit.called`, `visit.cancelled`, `sale.completed`, `sale.voided`, `cash.closed`, `trial.ending`.
- Los handlers son idempotentes. El módulo de notificaciones escucha `visit.called` y actúa solo si `has_module(org, 'notifications')`.
- Notificaciones detrás de una interfaz `NotificationProvider` (hoy link `wa.me` o email; mañana API oficial de WhatsApp).

## 7. Tiempo real y páginas públicas
- **Vistas internas:** suscripción a cambios de `visits` filtrada por `branch_id` (RLS aplica). Fallback: polling.
- **Públicas (`/fila/[token]`, `/tv/[displayToken]`, `/b/[slug]`):** nunca exponen tablas. Usan RPC por token y/o un canal de broadcast con payload mínimo (número de turno, nombre de pila o iniciales, posición, estimación). Jamás teléfono.
- `display_token` y `public_token`: aleatorios, no adivinables, revocables.
- Check-in por QR: límite de frecuencia por IP/dispositivo, máximo de tickets activos por teléfono, y el negocio puede apagarlo (`qr_checkin_enabled`). El staff puede cancelar cualquier ticket. El formulario muestra aviso de privacidad.

## 8. Trial y suscripción
| Estado | Qué pasa |
|---|---|
| Fase (`subscription_phase`) | Cuándo | Qué pasa |
|---|---|---|
| `trial` | Hasta las 00:00 (hora del negocio) del día 11 | Funciones del Pro con límites del Inicial; banner "te quedan N días (hasta el dd/mm)" |
| `active` | Pago al día (`current_period_end`) | Plan pagado; aviso 5 días antes de vencer |
| `grace` | 0 a 3 días después de vencer (prueba o pago) | Sigue operando todo, banner rojo con la fecha de corte |
| `read_only` | 3 a 10 días después de vencer | Ve y exporta, no carga datos |
| `canceled` | 10 días después de vencer, o suspendido desde el backoffice | Sin acceso (el dueño ve "Mi plan"); datos conservados |
La fase se calcula por fechas (no depende de que corra el cron); el cron diario solo actualiza `status` y emite `trial.ending`. Cobro manual: el backoffice registra cada pago (`platform_payments`) y extiende el período (si renueva el mismo plan, se suma al final del vigente).

## 9. PWA y dispositivos
- Una app, **superficies por rol**; mapa en `docs/screens.md`. Escritorio: menú lateral. Celular: barra inferior. Dialog en escritorio, bottom sheet en celular.
- Service worker: cachear solo el shell de la app. Las escrituras requieren conexión; mostrar aviso claro de "sin conexión".
- Push: en iPhone solo funciona con la PWA instalada en la pantalla de inicio (guiar al usuario).
- Impresión del número: empezar con `window.print()` en formato 80 mm; impresión directa a térmica queda para después.

## 10. Entornos, CI y pruebas
- Local (`supabase start`), staging y producción (proyectos separados). Producción en plan pago de Supabase (backups, sin pausa por inactividad).
- CI: lint, tipos, pgTAP (RLS), Vitest, Playwright del flujo cola → cobro → cierre de caja. Migraciones aplicadas por CLI.
- Pruebas prioritarias: RLS; concurrencia de numeración (sin duplicados); atomicidad de `complete_sale`; entitlements; idempotencia de cobro.
- Viewports de e2e: tablet 1280×800, celular 390×844, escritorio 1440×900.
- Observabilidad: Sentry y tabla `events` (o PostHog) con hitos de activación: primera venta, primer cierre de caja, primer barbero, primer reporte visto.

## 11. Seguridad y privacidad
- Datos personales de clientes mínimos (nombre; teléfono opcional). Aviso de privacidad en el check-in. Los logs no llevan datos personales.
- Secretos fuera del repo; `service_role` solo en servidor.
- Exportación CSV disponible para el negocio. Revisar la normativa de protección de datos vigente antes de lanzar.

## 12. Orden de construcción
0. Fundación del repo (esta base: Next, tokens, docs, Supabase init, lint de fronteras, tests base). ✅
1. Auth, tenant, roles, RLS, esqueleto de entitlements, tests de RLS. ✅
2. Catálogo (servicios, productos, equipo) y reglas de comisión. ✅ (comisiones opcionales, apagadas por defecto)
3. Cola (`visits`) con vista de mostrador y "Mi fila". ✅ (refresco cada 5 s; Realtime pendiente)
4. Cobro: ventas, pagos, stock y caja. ✅ (venta sin stock bloqueada; anular solo con la caja abierta)
5. Reportes y metas. ✅ (comisiones 2.2 / 5.4 quedan para cuando se activen)
6. Onboarding, trial y backoffice. ✅ (invitaciones por correo; tarea diaria con pg_cron)
7. Pantalla TV, QR y seguimiento del cliente. ✅ (refresco cada 5 s; Realtime pendiente)
8. Módulos extra: agenda y notificaciones.
Los pasos 1 a 6 ya son vendibles; el 7 es la diferencia visible en el trial.

## 13. Decisiones
**Cerradas**
- 27/11/2026 — Comisiones opcionales por negocio: `org_settings.commission_mode` (`none` por defecto, `percentage`; extensible a monto fijo o alquiler de sillón). Con `none` la UI no muestra porcentajes ni pantallas de comisiones; las columnas quedan listas. El interruptor va en Configuración (5.3).
- 27/11/2026 — Planes: todos incluyen el core completo; se diferencian solo por `max_branches` y `max_staff`. La pantalla 6.2 de Stitch se corrige (ver `docs/screens.md`).

- 27/11/2026 — Stock: no se vende un producto con control de stock si no hay unidades ("Stock insuficiente de X (quedan N)"). Para no controlar, se apaga "Controlar stock" en el producto.

- 28/11/2026 — Invitaciones por correo (Supabase Auth): usuario nuevo → `inviteUserByEmail` (clave secreta, solo en `*.server.ts`); usuario existente → enlace de acceso. Los enlaces usan `token_hash` → `/auth/callback` → `/invitacion/<token>`. Plantillas en español en `supabase/templates/`.

- 28/11/2026 — Planes por funciones (reemplaza "solo por límites"): Inicial = fila, QR/TV, cobro, caja, reporte del día; Pro suma stock, comisiones, metas, reportes de semana/mes, exportar, cobro del barbero y rol encargado; Multi suma el consolidado. Prueba = 10 días hasta el fin del día, funciones del Pro, límites del Inicial. Al vencer: 3 días de gracia operando, después solo lectura; 10 días después, cancelada.
- 29/11/2026 — Backoffice: nunca se pierden días pagados; al cambiar de plan se convierten por precio, redondeando a favor del cliente (detalle en `docs/data-model.md`). Sin "entrar como el cliente": la ficha muestra uso, no facturación ni datos de sus clientes.
- 28/11/2026 — Avisos de vencimiento: banner en la app + lista "Para hacer hoy" en el backoffice con WhatsApp al dueño (se pide su celular en el registro). Sin correos automáticos por ahora.

**Producción**
- Dominio: **glod.manageopy.com** (Vercel). `NEXT_PUBLIC_SITE_URL=https://glod.manageopy.com`; en Supabase, Site URL `https://glod.manageopy.com` y Redirect URLs acotado a `https://glod.manageopy.com/auth/callback`.

**Pendiente para producción**
- Configurar SMTP propio en Supabase (p. ej. Resend o SendGrid) y pegar las plantillas de `supabase/templates/` en el dashboard (Authentication → Emails); sin eso los correos salen del servidor de prueba de Supabase, con límite bajo y riesgo de spam.
- Activar "Confirm email" en producción (en local está apagado).
- Activar Cloudflare Turnstile en Supabase Auth (Bot & Abuse Protection) para frenar spam en `/empezar` y `/recuperar-clave`; las acciones de auth ya reenvían `cf-turnstile-response` y la CSP ya permite `challenges.cloudflare.com`.
- Cuando se habilite Google OAuth (u otro proveedor): configurarlo en Supabase Auth apuntando a `https://glod.manageopy.com/auth/callback` y agregar el botón llamando a `signInWithOAuth("google")`. El callback, la CSP, COOP (`same-origin-allow-popups`) y `/cuenta` (crear contraseña inicial) ya están preparados.
- Completar `src/config/billing.ts` con los datos reales de cobro.
- Cargar el primer administrador: `insert into platform_admins (user_id) values ('<uuid>')`.

**Abiertas**
| Tema | Estado | Propuesta |
|---|---|---|
| Factura / IVA (SIFEN) | **A confirmar.** | MVP no emite factura; la venta se exporta a CSV. Dejarlo dicho en la venta y en la web. |
| Orden de rebanadas | Original arriba. | Considerar mover el paso 7 (TV/QR) justo después del 3: solo depende de la cola y es lo que impresiona en el trial. |
