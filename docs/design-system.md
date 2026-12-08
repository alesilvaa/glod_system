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

## Patrones de pantalla (04/12/2026)
Un solo patrón para que el usuario aprenda una vez. Componentes en `src/components/patterns/`.

| Para… | Usar | Reglas |
|---|---|---|
| Encabezar una página | `PageHeader` | Título + una línea de contexto. **Una** acción principal arriba a la derecha; las demás, secundarias. |
| Listar registros | `DataTable` | Columnas claras, búsqueda sin acentos, filtros (`FilterSelect`), orden por columna, "N de M" + Limpiar. Tocar la fila abre el registro. En celular las filas se apilan (`mobileRow`). Números a la derecha. |
| Acciones de una fila | `RowActions` (menú "⋯") | Lo que no es abrir: duplicar, desactivar, ver movimientos… Las destructivas, en rojo y separadas. |
| Crear o editar | `FormDialog` | Ventana centrada (≥ 640 px) o hoja desde abajo (celular). Pie fijo con Cancelar y Guardar; Enter guarda. Con cambios sin guardar, pide confirmar antes de cerrar. Montarla solo mientras está abierta. |
| Ver un registro con historial | `DetailSheet` | Panel al costado (o desde abajo en celular). Para editar, abre una `FormDialog`. |
| Estado de un registro | `StatusBadge` | Punto + texto, nunca solo color. |
| Anular / borrar | `ReasonDialog` | Motivo obligatorio; nada se borra de verdad. |
| Confirmar sin motivo | `ConfirmDialog` | Quitar a alguien del equipo, renovar el enlace de la TV. Dice qué pasa después. Nunca `window.confirm`. |

Nada de formularios a media pantalla al lado de una lista ni editores dentro de la misma tarjeta.

## Voz
"Vos", imperativo corto: "Sacá tu número", "Llamar siguiente", "Cobrar Gs. 125.000". Moneda `formatGs()`, hora 24 h, fecha `dd/mm` (`src/lib/dates.ts`). Nada de inglés en la UI.

## Movimiento
100–200 ms (`duration-100`/`duration-200`, `ease-out`). Sin animaciones decorativas.

## Portada pública (`/` y `/planes`, 08/12/2026)
Referencia aprobada: `docs/design/landing/landing-propuesta.dc.html`. Código: `src/components/marketing/landing/` + `landing.css` (clases `gl-*`).
- **Concepto:** el número de turno es la marca. Cada sección se numera como un turno (`#01 El problema` … `#06 Preguntas`), tarjetas con forma de ticket troquelado y franjas del poste de barbero.
- **Tokens extra** (`@theme static` en `globals.css`; crecen en `md` 768 y `lg` 1024):
  | Token | Celular / tablet / escritorio | Uso |
  |---|---|---|
  | `accent-pole` `#D52B1E` | — | Solo decorativo (franjas, loader, insignia). Menos del 5 % de la pantalla; nunca texto sobre azul |
  | `text-display-hero` | 48 / 64 / 80 px, interlineado 1 | Titular del hero |
  | `text-display-section` | 32 / 40 / 48 px | Títulos de sección |
  | `text-display-ticket-xl` | 160 / 220 / 280 px | Número gigante de fondo (no en celular) |
  | `spacing-section-y` | 48 / 80 / 120 px | Alto de sección |
- **Movimiento (solo en la portada):** 400–700 ms, `cubic-bezier(0.2, 0, 0, 1)`, solo `transform` y `opacity`, una vez. Motion (`LazyMotion` + `m`, funciones cargadas aparte) para lo que entra al hacer scroll; el hero y el loader son CSS para no esperar JavaScript. Con movimiento reducido todo aparece sin desplazarse.
- **Loader:** solo en la primera visita de la sesión (`sessionStorage` `glod:intro`), ≤ 1,2 s, se saltea con un toque o una tecla. Va primero en el layout para no retrasar el primer dibujo.
- **Textos:** cuerpo 17/18 px, nada debajo de 14 px (lo verifica `e2e/landing.spec.ts`). La marca siempre «Glød», también dentro de títulos en mayúsculas (`.gl-wordmark`).
- **Precios:** de la base con `getPublicPlans()` (sin sesión, en caché por hora): `/` y `/planes` muestran lo mismo y funcionan sin JavaScript. En la portada el límite se dice «barberos» (`max_staff` cuenta la tabla `staff`).
