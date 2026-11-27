/**
 * Única puerta de acceso a módulos y límites (docs/architecture.md §5).
 * Nunca `if (plan === "pro")`: usar can() y limit(). El backend valida lo mismo con
 * has_module() / org_limit() en SQL; esto solo decide qué mostrar en la UI.
 */

export const MODULE_CODES = [
  // core: siempre activos
  "queue",
  "catalog",
  "sales",
  "cash",
  "commissions",
  "reports",
  "goals",
  "public_queue",
  "inventory",
  // add-ons
  "appointments",
  "notifications",
] as const;

export type ModuleCode = (typeof MODULE_CODES)[number];
export type Capability = `module:${ModuleCode}`;

export const CORE_MODULES: readonly ModuleCode[] = [
  "queue",
  "catalog",
  "sales",
  "cash",
  "commissions",
  "reports",
  "goals",
  "public_queue",
  "inventory",
];

export const LIMIT_KEYS = ["max_branches", "max_staff", "max_active_tickets_per_branch"] as const;
export type LimitKey = (typeof LIMIT_KEYS)[number];

export type SubscriptionStatus = "trialing" | "expired" | "active" | "canceled";

/** Lo que el servidor resuelve para una org (de org_modules + plan_limits + overrides). */
export type Entitlements = {
  status: SubscriptionStatus;
  modules: ReadonlySet<ModuleCode>;
  /** null = ilimitado. Clave ausente = 0 (cerrado por defecto). */
  limits: Partial<Record<LimitKey, number | null>>;
};

/**
 * ¿La org puede usar esta capacidad? Core siempre true salvo cuenta cancelada.
 * Los planes se diferencian solo por límites; los módulos activables son los add-ons.
 */
export function can(ent: Entitlements, capability: Capability): boolean {
  if (ent.status === "canceled") return false;
  const code = capability.slice("module:".length) as ModuleCode;
  if (CORE_MODULES.includes(code)) return true;
  return ent.modules.has(code);
}

/** ¿Puede escribir? En `expired` la cuenta queda en solo lectura (con exportación CSV). */
export function canWrite(ent: Entitlements): boolean {
  return ent.status === "trialing" || ent.status === "active";
}

/** Límite numérico. Infinity = ilimitado. */
export function limit(ent: Entitlements, key: LimitKey): number {
  if (!(key in ent.limits)) return 0;
  const value = ent.limits[key];
  return value === null || value === undefined ? Infinity : value;
}

/** ¿Se puede agregar uno más? (p. ej. un barbero cuando ya hay `current`). */
export function withinLimit(ent: Entitlements, key: LimitKey, current: number): boolean {
  return current < limit(ent, key);
}
