/**
 * Única puerta de acceso a funciones y límites (docs/architecture.md §5).
 * Nunca `if (plan === "pro")`: usar can() y limit(). La base valida lo mismo con
 * has_module() / org_limit(); esto solo decide qué mostrar en la UI.
 * Qué función trae cada plan es un dato (tabla plan_modules), no código.
 */

export const MODULE_CODES = [
  // core: todos los planes
  "queue", "catalog", "sales", "cash", "reports", "public_queue", "barber_charge",
  // Pro
  "inventory", "commissions", "goals", "reports_advanced", "export", "manager_role",
  // Multi
  "multi_branch",
  // agregados
  "appointments", "notifications",
] as const;

export type ModuleCode = (typeof MODULE_CODES)[number];
export type Capability = `module:${ModuleCode}`;

export const CORE_MODULES: readonly ModuleCode[] = ["queue", "catalog", "sales", "cash", "reports", "public_queue", "barber_charge"];

/** Nombre para mostrar de cada función (candados "Disponible en Pro" y tarjetas de planes). */
export const MODULE_LABELS: Record<ModuleCode, string> = {
  queue: "Turnos por orden de llegada (mostrador y celular)",
  catalog: "Catálogo y equipo",
  sales: "Cobro y venta de productos",
  cash: "Caja diaria con cierre",
  reports: "Reporte del día",
  public_queue: "QR en la puerta, TV y seguimiento del cliente",
  inventory: "Control de stock y alertas",
  commissions: "Comisiones y liquidación",
  goals: "Metas por barbero y «Mi día»",
  reports_advanced: "Reportes de semana y mes con comparación",
  export: "Exportar ventas a Excel",
  barber_charge: "El barbero cobra desde su celular",
  manager_role: "Rol encargado",
  multi_branch: "Consolidado de todas las sucursales",
  appointments: "Agenda con horario",
  notifications: "Avisos por WhatsApp",
};

export const LIMIT_KEYS = ["max_branches", "max_staff", "max_active_tickets_per_branch"] as const;
export type LimitKey = (typeof LIMIT_KEYS)[number];

export type SubscriptionStatus = "trialing" | "expired" | "active" | "canceled";
/** trial: prueba · active: pago al día · grace: venció hace < 3 días (opera) · read_only · canceled */
export type SubscriptionPhase = "trial" | "active" | "grace" | "read_only" | "canceled";

/** Lo que el servidor resuelve para una org (get_entitlements). */
export type Entitlements = {
  status: SubscriptionStatus;
  phase: SubscriptionPhase;
  /** Funciones habilitadas (ya incluye core y agregados) según la base. */
  modules: ReadonlySet<ModuleCode>;
  /** null = ilimitado. Clave ausente = 0 (cerrado por defecto). */
  limits: Partial<Record<LimitKey, number | null>>;
};

/** ¿La org puede usar esta función? Lo decide la lista que calcula la base. */
export function can(ent: Entitlements, capability: Capability): boolean {
  if (ent.phase === "canceled") return false;
  return ent.modules.has(capability.slice("module:".length) as ModuleCode);
}

/** ¿Puede cargar datos? En prueba, activo y los 3 días de gracia. */
export function canWrite(ent: Entitlements): boolean {
  return ent.phase === "trial" || ent.phase === "active" || ent.phase === "grace";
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

const DAY = 86_400_000;

/**
 * Días que quedan hasta `endsAt` (que es medianoche, hora del negocio). Con fin el 08/12 00:00,
 * el 28/11 quedan 10 días y el 07/12 queda 1 ("último día").
 */
export function daysUntil(endsAt: Date, now = new Date()): number {
  return Math.max(0, Math.ceil((endsAt.getTime() - now.getTime()) / DAY));
}

/** Último día incluido (el día anterior a la medianoche de fin). */
export function lastIncludedDay(endsAt: Date): Date {
  return new Date(endsAt.getTime() - 1000);
}
