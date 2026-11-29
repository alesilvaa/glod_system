import "server-only";

import { cache } from "react";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { fetchEntitlements, type OrgEntitlements } from "@/modules/platform/entitlements/server";
import type { Database } from "@/lib/supabase/database.types";
import type { MemberRole } from "./roles";

export const CONTEXT_COOKIE = "glod_ctx";

export type SessionUser = {
  id: string;
  email: string | null;
  name: string | null;
  providers: string[];
  hasPassword: boolean;
};

export type BranchAccess = {
  id: string;
  name: string;
  address: string | null;
  activeStaff: number;
};

export type OrgAccess = {
  orgId: string;
  orgName: string;
  orgSlug: string;
  role: MemberRole;
  branches: BranchAccess[];
};

export type CommissionMode = Database["public"]["Enums"]["commission_mode"];

export type OrgSettings = {
  commissionMode: CommissionMode;
  barberCanCharge: boolean;
};

export type AppContext = {
  user: SessionUser;
  org: { id: string; name: string; slug: string };
  branch: { id: string; name: string };
  /** Sucursales del negocio a las que el usuario tiene acceso. */
  branches: BranchAccess[];
  role: MemberRole;
  entitlements: OrgEntitlements;
  settings: OrgSettings;
  /** Barbero vinculado a este usuario en la sucursal actual (si lo hay). */
  staffId: string | null;
};

/** Usuario actual (verifica el JWT). null si no hay sesión. */
export const getUser = cache(async (): Promise<SessionUser | null> => {
  // La sesión depende del request (y de la hora, al validar el JWT): nunca se prerenderiza.
  await connection();
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims?.sub) return null;
  const meta = (claims.user_metadata ?? {}) as { full_name?: string; password_set?: boolean };
  const appMeta = (claims.app_metadata ?? {}) as { provider?: string; providers?: unknown };
  const providers = Array.isArray(appMeta.providers)
    ? appMeta.providers.filter((p): p is string => typeof p === "string")
    : typeof appMeta.provider === "string"
      ? [appMeta.provider]
      : [];
  // Fail-closed: si no vienen providers en el token, asumimos que tiene clave y exigimos verificarla.
  const hasPassword = providers.length === 0 || providers.includes("email") || meta.password_set === true;
  return { id: claims.sub, email: (claims.email as string | undefined) ?? null, name: meta.full_name ?? null, providers, hasPassword };
});

/** Negocios y sucursales a los que el usuario tiene acceso (RLS filtra). */
export const listAccess = cache(async (): Promise<OrgAccess[]> => {
  const user = await getUser();
  if (!user) return [];
  const supabase = await createClient();

  const [{ data: memberships, error: mErr }, { data: branches, error: bErr }] = await Promise.all([
    supabase
      .from("memberships")
      .select("org_id, role, organizations!inner(name, slug)")
      .eq("user_id", user.id),
    supabase
      .from("branches")
      .select("id, org_id, name, address, staff(count)")
      .eq("active", true)
      .eq("staff.active", true)
      .order("created_at"),
  ]);
  if (mErr) throw mErr;
  if (bErr) throw bErr;

  return (memberships ?? [])
    .map((m) => ({
      orgId: m.org_id,
      orgName: m.organizations.name,
      orgSlug: m.organizations.slug,
      role: m.role,
      branches: (branches ?? [])
        .filter((b) => b.org_id === m.org_id)
        .map((b) => ({
          id: b.id,
          name: b.name,
          address: b.address,
          activeStaff: b.staff[0]?.count ?? 0,
        })),
    }))
    .filter((o) => o.branches.length > 0)
    .sort((a, b) => a.orgName.localeCompare(b.orgName, "es"));
});

function readContextCookie(value: string | undefined): { orgId: string; branchId: string } | null {
  if (!value) return null;
  const [orgId, branchId] = value.split(":");
  return orgId && branchId ? { orgId, branchId } : null;
}

/** Contexto completo de la sucursal elegida, o null si falta sesión o elección válida. */
export const getContext = cache(async (): Promise<AppContext | null> => {
  const user = await getUser();
  if (!user) return null;

  const selected = readContextCookie((await cookies()).get(CONTEXT_COOKIE)?.value);
  if (!selected) return null;

  const access = await listAccess();
  const org = access.find((o) => o.orgId === selected.orgId);
  const branch = org?.branches.find((b) => b.id === selected.branchId);
  if (!org || !branch) return null;

  const supabase = await createClient();
  const [entitlements, { data: settings, error }, { data: me }] = await Promise.all([
    fetchEntitlements(supabase, org.orgId),
    supabase.from("org_settings").select("commission_mode, barber_can_charge").eq("org_id", org.orgId).single(),
    supabase.from("staff").select("id").eq("user_id", user.id).eq("branch_id", branch.id).eq("active", true).maybeSingle(),
  ]);
  if (error) throw error;

  return {
    user,
    org: { id: org.orgId, name: org.orgName, slug: org.orgSlug },
    branch: { id: branch.id, name: branch.name },
    branches: org.branches,
    role: org.role,
    entitlements,
    settings: { commissionMode: settings.commission_mode, barberCanCharge: settings.barber_can_charge },
    staffId: me?.id ?? null,
  };
});

/** Para páginas internas: exige sesión y sucursal elegida (si no, redirige). */
export async function requireContext(next?: string): Promise<AppContext> {
  const user = await getUser();
  if (!user) redirect(next ? `/ingresar?next=${encodeURIComponent(next)}` : "/ingresar");
  const ctx = await getContext();
  if (!ctx) redirect(next ? `/elegir-sucursal?next=${encodeURIComponent(next)}` : "/elegir-sucursal");
  return ctx;
}
