---
name: "Glød — Barbería SaaS (Azul & Blanco)"
description: "Sistema de diseño de alto contraste para barberías walk-in en Paraguay: fondo azul profundo, tarjetas blancas nítidas y acentos azul cobalto."
---

## Overview

**Glød** es una plataforma SaaS walk-in-first para barberías en Paraguay ("Gus Peluquería"), pensada para tomar un número al llegar (por orden de llegada), registrar servicios por barbero, vender productos, cobrar rápido y seguir metas y reportes.

La estética combina un **fondo azul profundo (`#0F296B`)** que enmarca la interfaz con **tarjetas y superficies blancas (`#FFFFFF`)** de máximo contraste, tipografía condensada para números de turno/KPIs y botones táctiles de 48px–56px.

### Principios
1. **Velocidad:** Toda acción diaria (dar número, llamar siguiente, cobrar) en 1–2 taps.
2. **Legibilidad inmediata:** Fondo azul + tarjetas blancas para lectura en 2 segundos (y a 5 metros en TV).
3. **Áreas táctiles grandes:** Mínimo `48px`, acciones principales `56px`.
4. **Español de Paraguay ("vos"):** Etiquetas cortas e imperativas, moneda `Gs. 50.000`, hora 24h, fecha `dd/mm`.
5. **Estado accesible:** Color + ícono + etiqueta siempre juntos.

### Do's and Don'ts
- **Do** usar `tabular-nums` en precios (`Gs. 50.000`), números de turno (`#14`), temporizadores y tablas.
- **Do** usar íconos Lucide (`stroke-width="1.75"`) y mantener el fondo azul (`bg-app-bg`) con tarjetas blancas (`bg-surface`).
- **Don't** usar sombras pesadas ni efectos glassmorphism.
- **Don't** mostrar teléfonos privados en la pantalla pública de TV.

## Colors

Paleta basada en azul cobalto y marino profundo con superficies blancas de alto contraste:
- **Fondo principal (`app-bg`):** `#0F296B` (azul marino intenso) y `app-bg-elevated`: `#173687` (para barras laterales/cabeceras sobre el fondo azul).
- **Superficies (`surface`):** `#FFFFFF` (blanco puro) con texto `#0F172A` y texto secundario `#475569`.
- **Superficie tintada (`surface-tint`):** `#EFF4FF` (azul hielo suave para bloques internos dentro de tarjetas blancas).
- **Primario (`primary`):** `#1D4ED8` (azul cobalto vibrante) con hover `#1E40AF` y texto `#FFFFFF`.
- **Estados semánticos (alto contraste sobre blanco):**
  - **Disponible:** `#15803D` (`success`) sobre `#DCFCE7` (`success-bg`)
  - **Atendiendo:** `#1D4ED8` (`primary`) sobre `#DBEAFE` (`info-bg`)
  - **En descanso:** `#475569` (`neutral-status`) sobre `#F1F5F9` (`neutral-bg`)
  - **Espera larga / Diferencia:** `#B91C1C` (`danger`) sobre `#FEE2E2` (`danger-bg`)

```yaml
colors:
  app-bg: "#0F296B"
  on-app-bg: "#FFFFFF"
  app-bg-elevated: "#173687"
  on-app-bg-elevated: "#FFFFFF"
  app-border: "#294BA3"
  surface: "#FFFFFF"
  on-surface: "#0F172A"
  surface-tint: "#EFF4FF"
  on-surface-tint: "#0F172A"
  border-subtle: "#DCE4F5"
  text-main: "#0F172A"
  text-muted: "#475569"
  text-on-blue-muted: "#CBD5E1"
  primary: "#1D4ED8"
  on-primary: "#FFFFFF"
  primary-hover: "#1E40AF"
  accent-sky: "#0284C7"
  on-accent-sky: "#131313"
  success: "#15803D"
  on-success: "#FFFFFF"
  success-bg: "#DCFCE7"
  on-success-bg: "#14532D"
  danger: "#B91C1C"
  on-danger: "#FFFFFF"
  danger-bg: "#FEE2E2"
  on-danger-bg: "#7F1D1D"
  info: "#1D4ED8"
  on-info: "#FFFFFF"
  info-bg: "#DBEAFE"
  on-info-bg: "#1E3A8A"
  neutral-status: "#475569"
  on-neutral-status: "#FFFFFF"
  neutral-bg: "#F1F5F9"
  on-neutral-bg: "#334155"
```

## Typography

**Barlow Condensed** (SemiBold 600 / Bold 700) para números de turno, TV, KPIs y títulos en mayúsculas. **Inter** (Regular 400 / Medium 500 / SemiBold 600) para UI, tablas y cuerpo con `tabular-nums`.

Icons: Lucide

```yaml
typography:
  display-tv:
    fontFamily: "Barlow Condensed"
    fontSize: 180px
    fontWeight: 700
    lineHeight: 198px
    letterSpacing: 1px
  display-tv-mobile:
    fontFamily: "Barlow Condensed"
    fontSize: 32px
    fontWeight: 700
    lineHeight: 35px
    letterSpacing: 0.5px
  display-ticket:
    fontFamily: "Barlow Condensed"
    fontSize: 56px
    fontWeight: 700
    lineHeight: 62px
    letterSpacing: 0.5px
  display-ticket-mobile:
    fontFamily: "Barlow Condensed"
    fontSize: 32px
    fontWeight: 700
    lineHeight: 35px
    letterSpacing: 0.25px
  display-kpi:
    fontFamily: "Barlow Condensed"
    fontSize: 40px
    fontWeight: 700
    lineHeight: 44px
    letterSpacing: 0px
  display-kpi-mobile:
    fontFamily: "Barlow Condensed"
    fontSize: 32px
    fontWeight: 700
    lineHeight: 35px
    letterSpacing: 0px
  headline-lg:
    fontFamily: "Barlow Condensed"
    fontSize: 28px
    fontWeight: 700
    lineHeight: 31px
    letterSpacing: 0.56px
  headline-md:
    fontFamily: "Barlow Condensed"
    fontSize: 22px
    fontWeight: 600
    lineHeight: 24px
    letterSpacing: 0.44px
  headline-sm:
    fontFamily: "Inter"
    fontSize: 18px
    fontWeight: 600
    lineHeight: 24px
    letterSpacing: 0px
  body-lg:
    fontFamily: "Inter"
    fontSize: 17px
    fontWeight: 400
    lineHeight: 24px
    letterSpacing: 0px
  body-md:
    fontFamily: "Inter"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 22px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Inter"
    fontSize: 14px
    fontWeight: 500
    lineHeight: 20px
    letterSpacing: 0px
  label-sm:
    fontFamily: "Inter"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 17px
    letterSpacing: 0px
```

## Layout & Spacing

Grilla estricta de **8px**:
- **Mostrador (Tablet 1280x800):** División 60/40 entre fila en espera y estado de barberos.
- **Barbero / Cliente (Móvil 390x844):** Columna única con padding `16px` y botón principal fijo de `56px`.
- **TV (1920x1080):** División 60/40 de alto contraste legible a 5 metros.
- **Dueño (Desktop 1440x900):** Sidebar azul de `240px` + contenido blanco sobre fondo azul (`max-w-[1200px]`).

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 16px
  gutter-lg: 24px
  gutter-xl: 32px
  section: 48px
  page-margin: 24px
```

## Elevation & Depth

Contraste directo entre el fondo azul profundo (`app-bg`) y tarjetas blancas (`surface`) con bordes sutiles (`border-subtle`).

## Shapes

Tarjetas de `16px` (`rounded-lg`), botones e inputs de `12px` (`rounded`), y chips/badges tipo píldora (`rounded-full`).

```yaml
rounded:
  sm: 8px
  DEFAULT: 12px
  md: 12px
  lg: 16px
  full: 9999px
```

## Motion & Micro-interaction

Transiciones rápidas (`100ms`–`200ms`) para feedback táctil inmediato sin animaciones decorativas.

```yaml
motion:
  state-change:
    duration: 100ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 200ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-exit:
    duration: 150ms
    delay: 0ms
    timingFunction: cubic-bezier(0.3, 0, 1, 1)
```

## Voice & Content Strategy

Español de Paraguay ("vos"), directo y sin rodeos: "Sacá tu número", "Llamar siguiente", "Cobrar Gs. 125.000". Moneda `Gs. 50.000`, hora 24h, fecha `dd/mm`.

## Components

- `components/button.html` — `button-primary`, `button-secondary`, `button-tertiary`, `button-destructive`, `button-icon`, `button-with-icon`
- `components/chip.html` — `chip-action`, `chip-filter-selected`, `chip-input`, `chip-with-icon`
- `components/badge.html` — `badge-success`, `badge-warning`, `badge-status`, `badge-error`, `badge-numeric`, `badge-dot`
- `components/card.html` — `card-elevated`, `card-action`, `card-interactive-2`
- `components/modal.html` — `modal-standard`, `modal-alert`
