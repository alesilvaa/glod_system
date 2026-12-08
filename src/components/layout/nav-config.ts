import type { MemberRole } from "@/modules/core/tenants/roles";

/** Íconos disponibles para el menú (se resuelven en el cliente). */
export type NavIcon =
  | "LayoutGrid" | "ListOrdered" | "Receipt" | "Wallet" | "FileText" | "Percent" | "Contact"
  | "Scissors" | "Package" | "UsersRound" | "Target" | "UserCog" | "Settings" | "Sparkles";

/** Indicador en vivo al lado del ítem (ver useNavCounts). */
export type NavIndicator = "waiting" | "to_charge" | "cash";

export type NavItem = {
  href: string;
  label: string;
  icon: NavIcon;
  indicator?: NavIndicator;
  /** Otras rutas que también marcan este ítem como activo. */
  also?: string[];
};
export type NavGroup = { label: string | null; items: NavItem[] };

/**
 * Menú del dueño y del encargado, agrupado por tarea (docs/screens.md §Navegación):
 * lo del día primero (Atención), después lo que se consulta (Registros), el catálogo y los ajustes.
 * El encargado opera el local: sin servicios (precios), comisiones, metas ni ajustes del negocio.
 */
export function navGroups({ role, commissions }: { role: MemberRole; commissions: boolean }): NavGroup[] {
  const owner = role === "owner";
  if (!owner) {
    return [
      {
        label: "Atención",
        items: [
          { href: "/mostrador", label: "Fila", icon: "ListOrdered", indicator: "waiting", also: ["/mostrador/historial"] },
          { href: "/mostrador/cobro", label: "Cobro", icon: "Receipt", indicator: "to_charge" },
          { href: "/mostrador/caja", label: "Caja", icon: "Wallet", indicator: "cash" },
        ],
      },
      {
        label: "Registros",
        items: [
          { href: "/panel", label: "Resumen del día", icon: "LayoutGrid" },
          { href: "/mostrador/clientes", label: "Clientes", icon: "Contact" },
          { href: "/mostrador/ventas", label: "Ventas", icon: "FileText" },
        ],
      },
      {
        label: "Local",
        items: [
          { href: "/panel/productos", label: "Stock", icon: "Package" },
          { href: "/panel/equipo", label: "Equipo", icon: "UsersRound" },
        ],
      },
    ];
  }
  return [
    { label: null, items: [{ href: "/panel", label: "Resumen", icon: "LayoutGrid" }] },
    {
      label: "Atención",
      items: [
        { href: "/mostrador", label: "Fila", icon: "ListOrdered", indicator: "waiting", also: ["/mostrador/historial"] },
        { href: "/mostrador/cobro", label: "Cobro", icon: "Receipt", indicator: "to_charge" },
        { href: "/mostrador/caja", label: "Caja", icon: "Wallet", indicator: "cash" },
      ],
    },
    {
      label: "Registros",
      items: [
        { href: "/mostrador/clientes", label: "Clientes", icon: "Contact" },
        { href: "/mostrador/ventas", label: "Ventas", icon: "FileText" },
        ...(commissions ? [{ href: "/panel/comisiones", label: "Comisiones", icon: "Percent" } as const] : []),
      ],
    },
    {
      label: "Catálogo",
      items: [
        { href: "/panel/servicios", label: "Servicios", icon: "Scissors" },
        { href: "/panel/productos", label: "Productos", icon: "Package" },
        { href: "/panel/equipo", label: "Equipo", icon: "UsersRound" },
      ],
    },
    {
      label: "Ajustes",
      items: [
        { href: "/panel/metas", label: "Metas", icon: "Target" },
        ...(owner
          ? ([
              { href: "/panel/usuarios", label: "Usuarios", icon: "UserCog" },
              { href: "/panel/configuracion", label: "Configuración", icon: "Settings" },
              { href: "/panel/plan", label: "Mi plan", icon: "Sparkles" },
            ] as const)
          : []),
      ],
    },
  ];
}

/** Barra de abajo en celular: lo del día; el resto va en "Más". */
export const MOBILE_PRIMARY = ["/panel", "/mostrador", "/mostrador/cobro", "/mostrador/clientes"];
/** El encargado arranca por la Fila: su barra de abajo es la de la operación. */
export const MOBILE_PRIMARY_MANAGER = ["/mostrador", "/mostrador/cobro", "/mostrador/caja", "/mostrador/clientes"];

export function isNavActive(pathname: string, item: { href: string; also?: readonly string[] }): boolean {
  const matches = (href: string) =>
    href === "/panel" || href === "/mostrador" ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);
  return matches(item.href) || (item.also ?? []).some((h) => pathname === h || pathname.startsWith(`${h}/`));
}
