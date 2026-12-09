"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { CONTEXT_COOKIE, listAccess } from "./context";
import { homeFor, safeNext } from "./roles";

const COOKIE_OPTIONS = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
  maxAge: 60 * 60 * 24 * 30,
};

/** Guarda la sucursal elegida (validando que el usuario tenga acceso) y va al inicio de su rol. */
export async function selectBranch(formData: FormData) {
  const orgId = String(formData.get("orgId") ?? "");
  const branchId = String(formData.get("branchId") ?? "");

  const org = (await listAccess()).find((o) => o.orgId === orgId);
  if (!org || !org.branches.some((b) => b.id === branchId)) redirect("/elegir-sucursal");

  (await cookies()).set(CONTEXT_COOKIE, `${orgId}:${branchId}`, COOKIE_OPTIONS);
  redirect(safeNext(String(formData.get("next") ?? "")) ?? homeFor(org.role));
}

/** Si el usuario tiene una sola sucursal, la elige sola. Devuelve la ruta de destino. */
export async function autoSelectBranch(): Promise<string> {
  const access = await listAccess();
  if (access.length === 0) {
    // Equipo de Glød sin negocio propio → backoffice. Si no, retoma el registro: crear su barbería.
    const { data: isAdmin } = await (await createClient()).rpc("bo_is_admin");
    return isAdmin ? "/backoffice" : "/empezar/negocio";
  }
  const only = access.length === 1 && access[0].branches.length === 1 ? access[0] : null;
  if (!only) return "/elegir-sucursal";
  (await cookies()).set(CONTEXT_COOKIE, `${only.orgId}:${only.branches[0].id}`, COOKIE_OPTIONS);
  // Dueño que dejó el registro a medias (sin barberos): retoma el paso del equipo.
  if (only.role === "owner") {
    const { data } = await (await createClient()).rpc("get_setup_progress", { _org: only.orgId });
    if (data && (data as { staff?: boolean }).staff === false) return "/empezar/equipo";
  }
  return homeFor(only.role);
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  (await cookies()).delete(CONTEXT_COOKIE);
  redirect("/ingresar");
}
