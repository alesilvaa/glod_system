import { Suspense } from "react";
import { redirect } from "next/navigation";
import { LogOut } from "lucide-react";
import { GlodMark } from "@/components/layout/glod-mark";
import { ForbiddenState, LoadingState } from "@/components/states/states";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/server";
import { signOut } from "@/modules/core/tenants/actions";
import { getUser } from "@/modules/core/tenants/context";
import { getPlans } from "@/modules/platform/billing/queries";
import { OrgTable, type BoOrg } from "./org-table";

export const metadata = { title: "Backoffice" };
export const instant = false;

async function Backoffice() {
  const user = await getUser();
  if (!user) redirect("/ingresar?next=/backoffice");
  const supabase = await createClient();
  const { data: isAdmin } = await supabase.rpc("bo_is_admin");
  if (!isAdmin) return <ForbiddenState className="mx-auto max-w-md" title="Solo para el equipo de Glød" description="Esta sección es interna." />;
  const [{ data: orgs, error }, plans] = await Promise.all([supabase.rpc("bo_list_orgs"), getPlans()]);
  if (error) throw error;
  const list = (orgs ?? []) as BoOrg[];
  const count = (s: BoOrg["status"]) => list.filter((o) => o.status === s).length;
  return (
    <div className="flex flex-col gap-6">
      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        {[["Negocios", list.length], ["En prueba", count("trialing")], ["Activos", count("active")], ["Vencidos", count("expired")],
          ["Pidieron plan", list.filter((o) => o.requested_plan_code).length]].map(([k, v]) => (
          <div key={k} className="rounded-2xl bg-surface p-4 text-text-main">
            <dt className="text-label-lg text-text-muted">{k}</dt><dd className="num text-display-kpi-mobile">{v}</dd>
          </div>
        ))}
      </dl>
      <OrgTable orgs={list} plans={plans.map((p) => ({ code: p.code, name: p.name }))} />
    </div>
  );
}

export default function Page() {
  return (
    <div className="flex min-h-dvh flex-1 flex-col bg-app-bg">
      <header className="flex items-center justify-between border-b border-app-border bg-app-bg-elevated px-4 py-3">
        <GlodMark subtitle="Backoffice interno" />
        <form action={signOut}>
          <Button type="submit" variant="ghost" size="touch" className="text-on-app-bg hover:bg-app-border hover:text-on-app-bg"><LogOut /> Salir</Button>
        </form>
      </header>
      <main className="mx-auto flex w-full max-w-[1200px] flex-1 flex-col gap-6 p-4 lg:p-8">
        <h1 className="font-display text-headline-lg uppercase">Negocios</h1>
        <Suspense fallback={<LoadingState />}>
          <Backoffice />
        </Suspense>
      </main>
    </div>
  );
}
