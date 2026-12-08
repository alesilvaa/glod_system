import { Suspense } from "react";
import Link from "next/link";
import { LoadingState } from "@/components/states/states";
import { publicEnv } from "@/lib/env";
import { cn } from "@/lib/utils";
import { createClient } from "@/lib/supabase/server";
import { StaffTable } from "@/modules/core/catalog/components/catalog-tables";
import { getStaff } from "@/modules/core/catalog/queries";
import { TeamView, type Invitation, type Member } from "@/modules/core/tenants/components/team-view";
import { requireContext, type AppContext } from "@/modules/core/tenants/context";
import { can, canWrite, limit } from "@/modules/platform/entitlements";

export const metadata = { title: "Equipo" };

/**
 * Equipo: una sola pantalla para la gente del local (docs/screens.md 5.2 y 5.6).
 * "Barberos" (sillón, foto, comisión) y, para el dueño, "Accesos y permisos" (quién entra y con qué rol).
 */
async function Content({ searchParams }: { searchParams: PageProps<"/panel/equipo">["searchParams"] }) {
  const ctx = await requireContext("/panel/equipo");
  const owner = ctx.role === "owner";
  const view = owner && (await searchParams).vista === "accesos" ? "accesos" : "barberos";
  return (
    <>
      {owner ? (
        <nav aria-label="Equipo" className="mx-auto flex w-full max-w-[1200px] gap-1 px-4 pt-4 lg:px-8 lg:pt-6">
          {([["barberos", "Barberos", "/panel/equipo"], ["accesos", "Accesos y permisos", "/panel/equipo?vista=accesos"]] as const).map(([v, label, href]) => (
            <Link key={v} href={href} aria-current={view === v ? "page" : undefined}
              className={cn("flex h-11 items-center rounded-xl px-4 text-label-lg",
                view === v ? "bg-surface text-primary" : "text-on-blue-muted hover:bg-app-bg-elevated hover:text-on-app-bg")}>
              {label}
            </Link>
          ))}
        </nav>
      ) : null}
      {view === "accesos" ? <Access ctx={ctx} /> : <Barbers ctx={ctx} />}
    </>
  );
}

async function Barbers({ ctx }: { ctx: AppContext }) {
  // La comisión de cada barbero la ve y la define solo el dueño.
  const showCommission = ctx.role === "owner" && ctx.settings.commissionMode !== "none" && can(ctx.entitlements, "module:commissions");
  const staff = await getStaff(ctx.org.id);
  return (
    <StaffTable staff={staff} orgId={ctx.org.id} branch={ctx.branch} branches={ctx.branches.map((b) => ({ id: b.id, name: b.name }))}
      showCommission={showCommission} canWrite={canWrite(ctx.entitlements)} maxStaff={limit(ctx.entitlements, "max_staff")} />
  );
}

async function Access({ ctx }: { ctx: AppContext }) {
  const supabase = await createClient();
  const [{ data: members, error }, invitations, { data: staff }] = await Promise.all([
    supabase.rpc("list_members", { _org: ctx.org.id }),
    supabase.from("invitations").select("id, email, role, created_at, expires_at, branch_ids, staff_id, token")
      .eq("org_id", ctx.org.id).is("accepted_at", null).is("revoked_at", null).gt("expires_at", new Date().toISOString())
      .order("created_at", { ascending: false }),
    supabase.from("staff").select("id, display_name, branch_id, user_id").eq("org_id", ctx.org.id).eq("active", true).order("display_name"),
  ]);
  if (error) throw error;
  return (
    <TeamView isOwner managerAllowed={can(ctx.entitlements, "module:manager_role")} orgName={ctx.org.name} siteUrl={publicEnv().NEXT_PUBLIC_SITE_URL}
      members={(members ?? []) as Member[]} invitations={(invitations.data ?? []) as Invitation[]}
      branches={ctx.branches.map((b) => ({ id: b.id, name: b.name }))}
      staff={(staff ?? []).map((s) => ({ id: s.id, name: s.display_name, branchId: s.branch_id, userId: s.user_id }))} />
  );
}

export default function Page({ searchParams }: PageProps<"/panel/equipo">) {
  return (
    <Suspense fallback={<LoadingState className="p-6" />}>
      <Content searchParams={searchParams} />
    </Suspense>
  );
}
