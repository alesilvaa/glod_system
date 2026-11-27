import type { Database } from "@/lib/supabase/database.types";

export type MemberRole = Database["public"]["Enums"]["member_role"];

export const ROLE_LABELS: Record<MemberRole, string> = {
  owner: "Dueño",
  manager: "Encargado",
  reception: "Cajero",
  barber: "Barbero",
};

/** Quién entra a cada superficie (docs/architecture.md §2). */
export const SURFACE_ROLES = {
  counter: ["owner", "manager", "reception"],
  barber: ["barber", "owner", "manager"],
  dashboard: ["owner", "manager"],
} as const satisfies Record<string, readonly MemberRole[]>;

export type Surface = keyof typeof SURFACE_ROLES;

/** Pantalla de inicio de cada rol. */
export function homeFor(role: MemberRole): string {
  switch (role) {
    case "owner":
    case "manager":
      return "/panel";
    case "reception":
      return "/mostrador";
    case "barber":
      return "/mi-fila";
  }
}

/** Evita redirecciones abiertas: solo rutas internas. */
export function safeNext(next: string | null | undefined): string | null {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return null;
  return next;
}
