# Sistema de diseño (implementación)

Fuente visual: `docs/design/DESIGN.md` (exportado de Stitch). Este archivo dice **cómo** se usa en código.
Tokens definidos en `src/app/globals.css` (Tailwind v4, bloque `@theme`). No hay `tailwind.config`.

## Modelo visual
Página azul profundo (`bg-app-bg`) + tarjetas blancas (`bg-surface`, `rounded-2xl`). Los componentes shadcn viven **dentro** de las tarjetas, por eso los tokens shadcn (`--background`, `--primary`, …) están mapeados a la paleta clara de Glød y el azul de fondo es una clase aparte.

```tsx
<main className="min-h-dvh bg-app-bg text-on-app-bg p-6">
  <section className="rounded-2xl bg-surface text-text-main p-4">…</section>
</main>
```

## Tokens → clases
| Token (DESIGN.md) | Clase Tailwind | Uso |
|---|---|---|
| `app-bg` `#0F296B` | `bg-app-bg` | Fondo de página |
| `app-bg-elevated` `#173687` | `bg-app-bg-elevated` | Header, sidebar, barra inferior |
| `app-border` | `border-app-border` | Divisores sobre azul |
| `text-on-blue-muted` | `text-on-blue-muted` | Texto secundario sobre azul |
| `surface` / `surface-tint` | `bg-surface` / `bg-surface-tint` | Tarjeta / bloque interno |
| `border-subtle` | `border-border-subtle` (= `border-border`) | Bordes en tarjetas |
| `text-main` / `text-muted` | `text-text-main` / `text-text-muted` | Texto en tarjetas |
| `primary` | `bg-primary` (shadcn) | Acción principal |
| `success` / `success-bg` | `text-success bg-success-bg` | Disponible |
| `info` / `info-bg` | `text-info bg-info-bg` | Atendiendo |
| `neutral-status` / `neutral-bg` | `text-neutral-status bg-neutral-bg` | En descanso |
| `danger` / `danger-bg` | `text-danger bg-danger-bg` | Espera larga, diferencia de caja |

Radios: `rounded-lg` 8 px · `rounded-xl` 12 px (botones, inputs) · `rounded-2xl` 16 px (tarjetas) · `rounded-full` (chips).

## Tipografía
| Estilo | Clase |
|---|---|
| Número de turno TV | `text-display-tv` |
| Número de ticket | `text-display-ticket` (celular: `text-display-ticket-mobile`) |
| KPI | `text-display-kpi` |
| Títulos | `text-headline-lg`, `text-headline-md` (Barlow Condensed, mayúsculas con `uppercase`) |
| Cuerpo | `text-body-lg`, `text-body-md`, `text-label-lg`, `text-label-sm` (Inter) |

`font-display` = Barlow Condensed, `font-sans` = Inter. Precios, números de turno y tiempos siempre con `tabular-nums` (utilidad `.num` lo aplica junto con `font-display`).

## Táctil
- Mínimo 48 px de alto (`h-12`); acción principal 56 px (`h-14`). Los `Button` de shadcn tienen tamaños `touch` y `touch-lg` agregados.
- La acción principal de cada pantalla se ve sin scroll (footer fijo en celular).
- Destructivas de un toque (ej. "Se retiró") → confirmación o "Deshacer".

## Estados obligatorios por pantalla
Componentes en `src/components/states/`:
| Estado | Componente | Regla |
|---|---|---|
| Cargando | `<LoadingState />` o `Skeleton` con la forma final | Nunca spinner de pantalla completa en el mostrador |
| Vacío | `<EmptyState title action />` | Siempre con la siguiente acción ("Agregá el primer cliente") |
| Error | `<ErrorState onRetry />` | Mensaje humano + reintentar; el detalle va a Sentry |
| Sin permiso | `<ForbiddenState />` | Decir quién puede hacerlo ("Pedile al dueño") |
| Sin conexión | `<OfflineBanner />` | Banner fijo; deshabilita botones de escritura |
| Trial | `<TrialBanner daysLeft />` | Días restantes; en `expired`, modo solo lectura |

## Voz
"Vos", imperativo corto: "Sacá tu número", "Llamar siguiente", "Cobrar Gs. 125.000". Moneda `formatGs()`, hora 24 h, fecha `dd/mm` (`src/lib/dates.ts`). Nada de inglés en la UI.

## Movimiento
100–200 ms (`duration-100`/`duration-200`, `ease-out`). Sin animaciones decorativas.
