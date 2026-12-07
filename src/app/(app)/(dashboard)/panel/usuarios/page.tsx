import { Suspense } from "react";
import { LoadingState } from "@/components/states/states";
import { createClient } from "@/lib/supabase/server";
import { TeamView, type Invitation, type Member } from "@/modules/core/tenants/components/team-view";
import { requireContext } from "@/modules/core/tenants/context";
import { can } from "@/modules/platform/entitlements";

export const metadata = { title: "Usuarios y permisos" };

async function Team() {
  const ctx = await requireContext("/panel/usuarios");
  const supabase = await createClient();
  const isOwner = ctx.role === "owner";
  const [{ data: members, error }, invitations, { data: staff }] = await Promise.all([
    supabase.rpc("list_members", { _org: ctx.org.id }),
    isOwner
      ? supabase.from("invitations").select("id, email, role, created_at, expires_at, branch_ids, staff_id")
          .eq("org_id", ctx.org.id).is("accepted_at", null).is("revoked_at", null).gt("expires_at", new Date().toISOString())
          .order("created_at", { ascending: false })
      : Promise.resolve({ data: [] }),
    supabase.from("staff").select("id, display_name, branch_id, user_id").eq("org_id", ctx.org.id).eq("active", true).order("display_name"),
  ]);
  if (error) throw error;
  return (
    <TeamView isOwner={isOwner} managerAllowed={can(ctx.entitlements, "module:manager_role")} members={(members ?? []) as Member[]} invitations={(invitations.data ?? []) as Invitation[]}
      branches={ctx.branches.map((b) => ({ id: b.id, name: b.name }))}
      staff={(staff ?? []).map((s) => ({ id: s.id, name: s.display_name, branchId: s.branch_id, userId: s.user_id }))} />
  );
}

export default function Page() {
  return (
    <Suspense fallback={<LoadingState className="p-6" />}>
      <Team />
    </Suspense>
  );
}
