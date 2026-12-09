# Glød — SaaS para barberías (Paraguay)

@AGENTS.md

> Este archivo es corto a propósito: el detalle vive en `docs/`.

## Qué es
SaaS multi-tenant para barberías **walk-in**: los clientes sacan un número y esperan su turno (como en una carnicería).
Núcleo: cola de turnos, servicios realizados por barbero, venta de productos, caja, comisiones, reportes y metas.
**Agenda con hora** y **automatizaciones (WhatsApp)** son módulos extra, activables por negocio.

Mercado: Paraguay. UI en español (es-PY, trato de "vos"). Moneda: guaraní (PYG), sin decimales, formato `Gs. 50.000`.
Zona horaria por defecto: `America/Asuncion`. Hay prueba gratuita de 10 días, sin tarjeta.
Nombre de marca: **Glød** (siempre así; nunca "GLØD" ni "Glod" en la UI). "Gus Peluquería" es solo el negocio de ejemplo de los diseños.

## Usuarios y dispositivos
| Rol | Dispositivo | Superficie (route group) |
|---|---|---|
| Recepción / encargado | Tablet horizontal o PC | Mostrador `(counter)` |
| Barbero | Celular | "Mi fila" `(barber)` |
| Dueño | PC o celular | Dashboard `(dashboard)` |
| Cliente | Celular, sin login | Páginas públicas `(public)` |
| Sala de espera | TV | `/tv/[displayToken]` |
| Equipo interno | PC | Backoffice `(backoffice)` |

## Stack
- **Next.js 16** (App Router, `cacheComponents` activo) + React 19 + TypeScript estricto
  - Esta versión cambia APIs: `middleware` ahora es `src/proxy.ts`; `params`, `searchParams`, `cookies()` y `headers()` son **async**. Leer `node_modules/next/dist/docs/` antes de usar una API que no conozcas.
- Tailwind v4 (tokens en `src/app/globals.css`, sin `tailwind.config`) + shadcn/ui (estilo base-nova), íconos Lucide, fuentes Barlow Condensed (display) + Inter (UI)
- TanStack Query, Zod 4, react-hook-form, Recharts
- Supabase: Postgres, Auth, RLS, Realtime, Cron/Edge Functions (región São Paulo)
- PWA instalable (manifest + service worker)
- Pruebas: Vitest, Playwright, pgTAP (tests de RLS)
- Errores: Sentry. Gestor de paquetes: **pnpm**

## Reglas que no se negocian
1. **Aislamiento entre negocios.** Toda tabla de negocio lleva `org_id` y tiene RLS. Cada tabla nueva se entrega con su política y su test de RLS.
2. **Permisos en el backend.** La UI solo oculta. Nunca `if (plan === 'x')`: usar `can(org, 'module:x')` y `limit(org, 'key')`.
3. **El core no conoce los módulos extra.** `modules/core` nunca importa de `modules/addons` (lo hace cumplir ESLint). Se comunican por eventos (`domain_events`).
4. **Dinero = entero (`bigint`, PYG).** Nunca floats. Se formatea solo en la UI con `formatGs()`.
5. **Snapshots en ventas.** `sale_items` guarda precio, costo y % de comisión al momento de la venta.
6. **Sin borrado real** en ventas, caja ni stock: estados (`voided`), `audit_log` y movimientos inversos.
7. **Operaciones multi-tabla = función SQL (RPC) transaccional**, no varias llamadas desde el cliente.
8. **Las páginas públicas no leen tablas.** Solo token + RPC o canal con payload mínimo (sin teléfonos; nombre de pila o iniciales).
9. **Cambios de esquema solo con migración** en `supabase/migrations/`. Nunca editar la base a mano.
10. **Mobile-first y táctil:** targets de al menos 48 px, acciones diarias en 1 o 2 toques; la acción principal visible sin scroll.
11. Nunca usar `service_role` en el cliente ni commitear secretos (`src/lib/supabase/admin.ts` es solo servidor).

## Estructura del repo
```
src/
  app/
    (marketing)/ (auth)/ (app)/{(dashboard)/,(counter)/} (barber)/ (backoffice)/
    (public)/b/[slug]/  (public)/fila/[token]/  (public)/tv/[displayToken]/
    api/
  modules/
    core/        tenants, catalog, queue, sales, cash, commissions, reports, goals
    addons/      appointments, notifications
    platform/    entitlements, trial, billing, audit, events
  lib/           supabase/, money (formatGs), dates, utils
  components/ui/ shadcn (no editar a mano salvo para aplicar tokens)
  proxy.ts       refresco de sesión de Supabase
supabase/        migrations/, tests/, functions/, seed.sql
docs/            architecture.md, data-model.md, screens.md, design-system.md, design/
scripts/         utilidades (p. ej. capture-design-screens.mjs)
```
Cada módulo: esquema Zod, queries, acciones, componentes. Ver `src/modules/README.md`.

## Comandos
```
pnpm dev                  # app local (http://localhost:3000)
pnpm lint && pnpm typecheck
pnpm test                 # Vitest
pnpm test:e2e             # Playwright
supabase start            # base local (requiere Docker)
supabase db reset         # migraciones + seed
supabase test db          # tests pgTAP (RLS)
supabase migration new <nombre>
pnpm db:types             # regenera src/lib/supabase/database.types.ts
```

## Dónde leer más
Las rutas van entre backticks a propósito: se leen cuando hacen falta, no se cargan siempre.
- Arquitectura y decisiones: `docs/architecture.md`
- Modelo de datos y reglas de negocio: `docs/data-model.md`
- Mapa de pantallas (ID → ruta → rol → datos): `docs/screens.md`
- Sistema de diseño (tokens y patrones de estado): `docs/design-system.md`
- Referencia visual aprobada: `docs/design/DESIGN.md` y `docs/design/screens/<ID>_<nombre>.png` (+ `code.html` exportado de Stitch)

## Cómo trabajar
- Trabajá por **rebanadas verticales** (migración + RPC + UI + test) y mostrá el plan antes de escribir código. Orden en `docs/architecture.md` §12.
- Para implementar una pantalla: buscar su ID en `docs/screens.md`, mirar su PNG en `docs/design/screens/`, usar los tokens de `docs/design-system.md` y reconstruir con shadcn. El HTML exportado de Stitch es solo referencia, no código final; las correcciones listadas en `docs/screens.md` mandan sobre el diseño.
- Cada pantalla cubre: cargando, vacío, error y sin permiso, además del estado normal (patrones en `docs/design-system.md`).
- Definición de hecho: tipos y lint ok, tests (RLS, RPC, e2e del flujo afectado), responsive en tablet y celular, sin textos en inglés en la UI.
- Si algo contradice estos documentos, frenar y preguntar antes de decidir.
