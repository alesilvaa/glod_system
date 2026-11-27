# Módulos

```
core/       cola, catálogo, ventas, caja, comisiones, reportes, metas  (nunca importa de addons/)
addons/     appointments, notifications                                 (escuchan domain_events)
platform/   entitlements, trial, billing, audit, events
```

Cada módulo, a medida que se implementa:
```
<modulo>/
  schema.ts       Zod: entradas de formularios y RPC
  queries.ts      lecturas (server) + query keys de TanStack Query
  actions.ts      Server Actions que llaman RPC ("use server")
  components/     UI propia del módulo
  index.ts        API pública: otros módulos importan SOLO desde acá
```

Reglas (ESLint, `eslint-plugin-boundaries`):
- `core` → puede importar `platform`, `lib`, `components`. **Nunca** `addons`.
- `addons` → puede importar `core` (solo su `index.ts`), `platform`, `lib`, `components`.
- `platform` → no importa `core` ni `addons`.
