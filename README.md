# Glød

SaaS para barberías walk-in en Paraguay: fila de turnos, cobro, caja, comisiones, reportes y metas.
Contexto para personas y agentes: [`CLAUDE.md`](CLAUDE.md) · Detalle: [`docs/`](docs/).

## Requisitos
- Node 22+ y pnpm 10
- Supabase CLI (`brew install supabase/tap/supabase`) y Docker Desktop corriendo
- Google Chrome (lo usan Playwright en local y los scripts de capturas)

## Primera vez
```bash
pnpm install
cp .env.example .env.local
supabase start          # anotá la URL y la "Publishable key" en .env.local
supabase db reset       # migraciones + seed
pnpm dev                # http://localhost:3000
```

## Usuarios de prueba (solo local)
Los crea `supabase db reset` desde [`supabase/seed.sql`](supabase/seed.sql) (ahí están el correo de cada rol y la contraseña): dueño y encargado de "Gus Peluquería" (2 sucursales), cajero, dos barberos y el dueño de "Otra Barbería" para probar aislamiento.
Correos (invitaciones, recuperar clave) en local: http://127.0.0.1:54324 (Mailpit).
Backoffice: entrá con `admin@glod.test` → `/backoffice`.

> Los e2e de la fila (`e2e/queue.spec.ts`) necesitan la base recién reseteada: corré `supabase db reset` antes de `pnpm test:e2e`.

## Comandos
| Comando | Qué hace |
|---|---|
| `pnpm dev` | App local |
| `pnpm check` | Lint (incluye fronteras core/addons) + tipos + Vitest |
| `pnpm test:e2e` | Playwright en tablet, celular y escritorio |
| `pnpm db:reset` / `pnpm db:test` | Base local / tests pgTAP de RLS |
| `pnpm db:types` | Regenera tipos de la base |
| `pnpm design:screens` | Regenera los PNG de `docs/design/screens/` |

## Superficies
| Ruta | Para quién |
|---|---|
| `/mostrador` | Recepción (tablet) |
| `/mi-fila` | Barbero (celular) |
| `/panel` | Dueño / encargado |
| `/b/[slug]`, `/fila/[token]`, `/tv/[displayToken]` | Cliente y TV, sin login |
