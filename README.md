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

## Producción en Vercel

En **Settings → Environment Variables**, configurá estas variables para **Production** antes del primer despliegue. Si usás **Preview**, configurá las variables también para ese entorno.

| Variable | Valor |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | URL del proyecto de Supabase en la nube. |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Clave **Publishable** del mismo proyecto de Supabase. |
| `NEXT_PUBLIC_SITE_URL` | `https://glod.manageopy.com` en producción. Se usa en los enlaces de acceso y los códigos QR. |
| `SUPABASE_SECRET_KEY` | Clave **Secret** del servidor, necesaria para sacar números por QR e invitar usuarios nuevos. |

Los valores de Supabase para producción se obtienen del proyecto en la nube. Guardá `SUPABASE_SECRET_KEY` como secreta en Vercel y mantené su nombre sin `NEXT_PUBLIC_`. Después de guardar las variables, ejecutá un **Redeploy** para que el nuevo build las reciba. [Variables de entorno de Vercel](https://vercel.com/docs/environment-variables) · [Claves de Supabase](https://supabase.com/docs/guides/getting-started/api-keys)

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
