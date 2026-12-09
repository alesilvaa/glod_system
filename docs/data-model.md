# Modelo de datos y reglas de negocio

Convenciones:
- PK `id uuid default gen_random_uuid()`. Toda tabla de negocio: `org_id uuid not null` + RLS + test pgTAP.
- Timestamps `timestamptz` (`created_at default now()`); fechas de negocio (`service_date`) calculadas en `America/Asuncion`.
- Dinero: `bigint` en guaraníes (sin decimales), nombres terminados en `_gs` (`price_gs`, `total_gs`).
- Porcentajes: `numeric(5,2)` (ej. `40.00`). La comisión se calcula y se guarda en `bigint` redondeando al guaraní.
- Sin `delete` en ventas, caja ni stock: `status`, `voided_at`, `voided_by`, `void_reason` y movimientos inversos.
- Columnas en inglés, UI en español.

Las tablas se crean en la rebanada indicada (R1…R8). Esta es la especificación; la verdad final es `supabase/migrations/`.

## Plataforma (R1)
| Tabla | Columnas clave | Notas |
|---|---|---|
| `organizations` | `name`, `slug` (único), `timezone` def. `America/Asuncion`, `currency` def. `PYG` | Un negocio = una org |
| `branches` | `org_id`, `name`, `address`, `display_token` (único, revocable), `qr_checkin_enabled` | Sucursal |
| `memberships` | `org_id`, `user_id` → `auth.users`, `role` (`owner`/`manager`/`reception`/`barber`), `branch_ids uuid[]` null = todas | Índice `(user_id, org_id)` único |
| `staff` | `org_id`, `branch_id`, `user_id` null, `display_name`, `photo_url`, `chair_label`, `status` (`available`/`busy`/`break`/`off`), `default_commission_pct`, `active` | Un barbero puede no tener login |
| `org_settings` | `org_id` PK, `commission_mode` (`none`/`percentage`, def. `none`), `barber_can_charge`, `ticket_footer`, `max_active_tickets_per_phone` | Comisiones opcionales: decisión del dueño |
| `audit_log` | `org_id`, `actor_id`, `action`, `entity`, `entity_id`, `diff jsonb` | Solo inserción; sin datos personales |
| `domain_events` | `org_id`, `name`, `payload jsonb`, `processed_at`, `attempts` | Outbox |

## Entitlements (R1)
| Tabla | Columnas clave |
|---|---|
| `modules` | `code` PK, `name`, `is_core` |
| `plans` | `code` PK, `name`, `price_gs`, `active` |
| `plan_modules` | `plan_code`, `module_code` |
| `plan_limits` | `plan_code`, `key`, `value int` (null = ilimitado) |
| `org_modules` | `org_id`, `module_code`, `source` (`plan`/`addon`/`manual`/`trial`), `enabled` |
| `org_limit_overrides` | `org_id`, `key`, `value` |
| `subscriptions` | `org_id`, `plan_code`, `status` (`trialing`/`expired`/`active`/`canceled`), `trial_ends_at`, `current_period_end` |

### Códigos de módulo
| Código | Core | Qué habilita |
|---|---|---|
| `queue` | ✓ | Fila walk-in, mostrador, Mi fila |
| `catalog` | ✓ | Servicios, productos (como ítems de venta), equipo |
| `sales` | ✓ | Cobro, medios de pago |
| `cash` | ✓ | Apertura/cierre de caja, egresos |
| `commissions` | ✓ | Cálculo y liquidación |
| `reports` | ✓ | Reportes y CSV |
| `goals` | ✓ | Metas |
| `public_queue` | ✓ | QR en puerta, seguimiento del cliente, TV |
| `inventory` | ✓ | Control de stock, alertas mínimas, `adjust_stock` |
| `appointments` | | Agenda con hora (add-on) |
| `notifications` | | Avisos WhatsApp/email (add-on) |

### Límites
`max_branches`, `max_staff`, `max_active_tickets_per_branch` (opcional).

### Planes (decidido 28/11/2026: por funciones; la fuente es la tabla `plan_modules`)
| Plan | Precio/mes | `max_branches` | `max_staff` | Funciones además del core |
|---|---|---|---|---|
| `starter` — Inicial Walk-in | Gs. 99.000 | 1 | 3 | — |
| `pro` — Pro Completo | Gs. 199.000 | 1 | 10 | `inventory`, `commissions`, `goals`, `reports_advanced`, `export`, `barber_charge`, `manager_role` |
| `multi` — Multi-sucursal | Gs. 499.000 | 5 | ilimitado | las del Pro + `multi_branch` |

Core (todos): `queue`, `catalog`, `sales`, `cash`, `reports` (solo el día), `public_queue`.
Prueba: funciones del Pro, límites del Inicial (el backoffice puede ampliar con `org_limit_overrides` o habilitar funciones con `org_modules`).
Agregados: Agenda `appointments` Gs. 45.000 · Avisos WhatsApp `notifications` · Sucursal extra (+1 a `max_branches`) Gs. 85.000.

### Pagos de la suscripción
`platform_payments`: `org_id`, `plan_code`, `months`, `amount_gs`, `method` (`transfer`/`cash`/`card`/`other`), `reference`, `period_start`, `period_end`, `paid_at`, `recorded_by`. Solo los escribe el backoffice (`bo_register_payment`); el dueño ve los suyos.

Backoffice (29/11/2026):
- **Un solo cálculo de vencimientos:** `private.next_period`. Lo usan la vista previa (`bo_preview_period`) y todas las acciones. Cada acción recibe la fecha mostrada (`_expected_end`) y no hace nada si ya no coincide (datos viejos o doble toque).
- **Nunca se pierden días pagados.** Pagar el mismo plan suma al final. Cambiar de plan (`bo_change_plan`, o un pago de otro plan) convierte los días: `techo(días × precio viejo ÷ precio nuevo)`. La prueba no tiene valor: el plan pago empieza hoy. Si la cuenta ya venció, los días y pagos cuentan desde hoy.
- **Suspender** guarda `subscriptions.suspended_at`; al reactivar (o pagar, o dar días) se devuelve el tiempo suspendido si le quedaban días. `canceled` sin `suspended_at` = cancelada por falta de pago. Si ya estaba vencida, no se reactiva sin pago o días.
- **Anular un pago** (`bo_void_payment`): deja de contar. Si fue el último cambio, la cuenta vuelve a `platform_payments.before`; si no, el plan y el vencimiento no se tocan. Nunca saltea un pago posterior válido. El dueño solo ve pagos válidos, sin `note`, `before` ni `void_reason` (permisos por columna: no usar `select *`).
- **Límites:** `org_limit` = el mayor entre el plan y `org_limit_overrides`. Un ajuste solo amplía. **Funciones:** `org_modules` con `source = 'manual'`.
- **Uso** (`private.org_usage`, solo cantidades y fechas; reglas en `backoffice/tasks.ts`): *sin uso* = 7 días o más sin turnos ni ventas; *en riesgo* = 4 a 6 días, o menos de la mitad de turnos que los 7 días anteriores (si hubo 10 o más); *nunca arrancó* = sin actividad después del primer día. Se calcula en prueba, activo y gracia.
- **"Para hacer hoy"** avisa que termina la prueba 3 días antes y el plan pago 7 días antes; también contactos agendados, pedidos de plan, vencidos y problemas de uso.
- **"Ya lo contacté"** (`bo_mark_contacted`): pausa 3 días los avisos que ya estaban. Lo que pasa después (pidió un plan, venció) y los contactos agendados se muestran igual.
- **Números:** MRR = último pago válido ÷ meses de cada cliente activo (con su descuento; si cambió de plan sin pagar, se ajusta por precio; cortesías = 0). "Pruebas que pagaron" = pagaron alguna vez ÷ (pagaron + se les venció la prueba). "No renovaron" = pagaban y su gracia terminó en los últimos 30 días (sin contar suspendidos). Registrados sin negocio: últimos 30 días, sin invitados ni equipo de Glød.
- **Interno:** `platform_accounts` (próximo y último contacto, motivo de suspensión) y `platform_notes` no tienen permisos de API: solo RPC `bo_*`. Las acciones `bo.*` de `audit_log` no las ve el negocio.

### Registro (03/12/2026)
- `create_organization(_name, _slug, _branch_name, _contact_phone)`: todo en una transacción. Si el mismo dueño repite el mismo nombre en menos de 10 minutos, devuelve ese negocio (`repeated: true`).
- `setup_starter_team(_branch, _barbers, _services)`: paso 3 en una transacción; reintentar no repite barberos (por nombre, en la sucursal) ni servicios (por nombre). El tope de barberos del plan deshace todo.
- `get_setup_progress(_org)`: los mismos 5 pasos que ve el backoffice (`private.org_usage`).

### Clientes (04/12/2026)
| Tabla | Columnas clave | Notas |
|---|---|---|
| `customers` | `org_id`, `name`, `phone` (normalizado `595…`), `notes`, `source` (`counter`/`qr`/`manual`), `forgotten_at` | Único `(org_id, phone)`: el mismo celular en otro negocio es otro cliente |
| `visits.customer_id` | FK a `customers` | Se llena al dar número, por QR o al corregir el celular |

- **Celular = clave.** `private.normalize_phone`: "0981 111-222", "+595 981 111222", "981111222" y "00595981111222" → `595981111222`. Sin celular válido no hay cliente (queda solo el turno).
- `private.link_customer` crea o reconoce por celular y **nunca cambia el nombre guardado** (lo que se escribe en un turno o en el QR queda solo en el turno). El QR no revela si alguien es cliente.
- Un número activo por cliente en el QR, aunque escriba el celular distinto (compara por `customer_id`).
- Lectura: `customers` solo dueño/encargado/cajero. **`visits.customer_phone` ya no se lee por la tabla** (el barbero no ve celulares): el mostrador usa `get_visit_contact`. Una columna nueva en `visits` hay que sumarla al `grant select (…)`.
- `forget_customer` (dueño/encargado, con motivo): nombre "Cliente borrado", sin celular ni notas, también en sus turnos; las ventas no cambian; la auditoría guarda solo el motivo.
- Migración: los turnos que ya tenían celular pasaron a ser clientes (nombre del turno más reciente).

### Escritura directa en tablas (03/12/2026)
- `memberships`: **nunca directo**. Solo `create_invitation` / `accept_invitation`, `change_member_role`, `remove_member`, `leave_org` y `create_organization` (así valen el consentimiento de la persona y las funciones del plan, p. ej. el rol encargado).
- `organizations`: el dueño solo actualiza `name` y `contact_phone`. La dirección (`slug`) está impresa en los carteles QR y no se cambia.
- `branches`: se insertan y actualizan solo `name`, `address`, `active` y `qr_checkin_enabled` (+ `org_id` al crear). El enlace de la TV se renueva con `regenerate_display_token`.
- Al agregar una columna editable desde la app, sumarla al `grant` correspondiente (si no, la base devuelve 42501).
- QR (`public_create_visit`): 5 números por dispositivo, 20 por IP en cada local y 60 por IP en total, cada 10 minutos. En la red celular muchos clientes comparten IP.
- Sin sesión (`anon`) solo se ejecutan las RPC de las páginas públicas: `get_public_branch`, `get_display_state`, `get_visit_status`, `cancel_visit_by_token` y `slug_available`. Las funciones auxiliares de permisos y del plan (`is_member`, `has_role`, `member_role`, `can_access_branch`, `has_module`, `org_limit`, `org_can_write`, `subscription_status`) son solo para `authenticated` (04/12/2026). Una función `security definer` nueva arranca con `revoke all … from public, anon`.

## Catálogo (R2)
| Tabla | Columnas clave | Notas |
|---|---|---|
| `services` | `org_id`, `name`, `price_gs`, `duration_min`, `commission_pct` null = la del barbero, `active`, `sort` | |
| `products` | `org_id`, `name`, `price_gs`, `cost_gs`, `commission_pct`, `track_stock`, `min_stock`, `active` | |
| `stock_levels` | `org_id`, `branch_id`, `product_id`, `qty` | Solo se modifica por RPC |
| `stock_movements` | `org_id`, `branch_id`, `product_id`, `qty_delta`, `reason` (`sale`/`void`/`adjust`/`purchase`), `ref_id` | Inmutable |

## Cola (R3)
| Tabla | Columnas clave | Notas |
|---|---|---|
| `queue_counters` | `branch_id`, `service_date`, `last_no` | PK compuesta; numeración atómica |
| `visits` | `org_id`, `branch_id`, `service_date`, `ticket_no`, `customer_name`, `customer_phone` null, `requested_staff_id` null, `served_by_staff_id`, `status`, `source` (`counter`/`qr`/`appointment`), `public_token`, `called_at`, `started_at`, `finished_at`, `cancelled_at` | Único `(branch_id, service_date, ticket_no)` |
| `visit_items` | `org_id`, `visit_id`, `service_id`/`product_id`, `staff_id`, `qty` | Lo que cargó el barbero; precio se congela recién en la venta |

Estados de `visits`: `waiting → called → in_service → pending_payment → done`; además `cancelled`, `no_show`. Transiciones en `docs/architecture.md` §4.

## Cobro y caja (R4)
| Tabla | Columnas clave | Notas |
|---|---|---|
| `cash_sessions` | `org_id`, `branch_id`, `opened_by`, `opening_gs`, `opened_at`, `closed_by`, `closed_at`, `counted_gs`, `expected_gs`, `difference_gs`, `status` (`open`/`closed`) | Una abierta por sucursal |
| `cash_movements` | `org_id`, `cash_session_id`, `kind` (`expense`/`withdrawal`/`deposit`), `amount_gs`, `note`, `voided_at`, `voided_by`, `void_reason` | Anulado = no cuenta en el esperado, pero sigue visible |
| `sales` | `org_id`, `branch_id`, `visit_id` null, `cash_session_id`, `client_request_id` (único por org), `total_gs`, `status` (`completed`/`voided`), `voided_*` | Venta suelta de producto sin visita: `visit_id` null |
| `sale_items` | `org_id`, `sale_id`, `item_type` (`service`/`product`), `service_id`/`product_id`, `staff_id`, `name_snapshot`, `qty`, `unit_price_gs`, `unit_cost_gs`, `commission_pct`, `commission_gs` | **Snapshot** |
| `payments` | `org_id`, `sale_id`, `method` (`cash`/`transfer`/`qr`/`card`), `amount_gs` | Varios por venta (dividir pago) |

Reglas:
- `complete_sale` exige caja abierta en la sucursal, suma de `payments` = `total_gs`, descuenta stock si el producto tiene `track_stock`, pasa la visita a `done`.
- `void_sale` (owner/manager): marca `voided`, revierte stock con movimiento inverso, registra en `audit_log`; no toca comisiones ya liquidadas (genera ajuste).
- `void_cash_movement` (owner/manager, caja abierta, con motivo): marca `voided_*` y registra en `audit_log`.
- `close_cash`: `expected_gs = opening_gs + efectivo de ventas + depósitos − egresos − retiros` (sin ventas ni movimientos anulados).
- **Cierre y concurrencia:** `close_cash` y `void_cash_movement` bloquean la caja (`for update`); `complete_sale` y `void_sale` la leen con `for share`. Así, nada entra en una caja mientras se cierra. Toda RPC nueva que toque una caja abierta debe respetarlo.
- Lectura: `list_sales` (un día **o** una caja, nunca un rango; sin costos ni comisiones) y `list_cash_closings` (paginado por `closed_at`). `cash_expected`, `cash_summary` y estas dos exigen `private.can_see_money`.

## Comisiones, metas y reportes (R5)
Todo lo de comisiones aplica solo si `org_settings.commission_mode <> 'none'`. Con `percentage`: % del servicio/producto si está cargado; si no, el % del barbero. `sale_items` guarda el % efectivo (0 si el negocio no usa comisiones).

| Tabla | Columnas clave |
|---|---|
| `commission_payouts` | `org_id`, `staff_id`, `period_start`, `period_end`, `amount_gs`, `paid_at`, `paid_by`, `status` |
| `goals` | `org_id`, `branch_id` null, `staff_id` null, `metric` (`revenue`/`services`/`products`), `period` (`day`/`week`/`month`), `target` |

Reportes como vistas o RPC (`report_sales_by_day`, `report_by_staff`), siempre con filtro de `org_id` y rol.

## Agenda y notificaciones (R8, add-ons)
- `appointments`: `org_id`, `branch_id`, `staff_id`, `starts_at`, `ends_at`, `customer_name`, `customer_phone`, `status`, `visit_id` (al llegar se convierte en visita). RLS además exige `has_module(org_id, 'appointments')`.
- `notification_log`: `org_id`, `event_id`, `channel`, `status`, `sent_at`. Sin contenido personal.
