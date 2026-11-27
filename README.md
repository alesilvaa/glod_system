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
