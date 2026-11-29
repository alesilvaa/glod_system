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

/** Evita redirecciones abiertas y loops: solo rutas internas válidas. */
export function safeNext(next: string | null | undefined): string | null {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return null;
  if (/[\u0000-\u001F\u007F\\]/.test(next)) return null;
  try {
    const parsed = new URL(next, "https://glod.invalid");
    if (parsed.origin !== "https://glod.invalid") return null;
    if (parsed.pathname === "/auth/callback" || parsed.pathname.startsWith("/auth/callback/")) return null;
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return null;
  }
}
