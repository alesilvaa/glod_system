import { Suspense } from "react";
import { ForbiddenState, LoadingState } from "@/components/states/states";
import { publicEnv } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import { requireContext } from "@/modules/core/tenants/context";
import { SettingsView } from "@/modules/core/tenants/components/settings-view";
import { can, limit } from "@/modules/platform/entitlements";

export const metadata = { title: "Configuración" };

async function Settings() {
  const ctx = await requireContext("/panel/configuracion");
  if (ctx.role !== "owner") return <main className="p-6"><ForbiddenState title="Solo el dueño cambia la configuración" /></main>;
  const supabase = await createClient();
  const [{ data: settings, error: sErr }, { data: branches, error: bErr }, { data: org }] = await Promise.all([
    supabase.from("org_settings").select("commission_mode, barber_can_charge, max_active_tickets_per_phone").eq("org_id", ctx.org.id).single(),
    supabase.from("branches").select("id, name, address, active, qr_checkin_enabled, display_token").eq("org_id", ctx.org.id).order("created_at"),
    supabase.from("organizations").select("contact_phone").eq("id", ctx.org.id).single(),
  ]);
  if (sErr) throw sErr;
  if (bErr) throw bErr;
  return (
    <SettingsView orgName={ctx.org.name} contactPhone={org?.contact_phone ?? null} slug={ctx.org.slug}
      features={{ commissions: can(ctx.entitlements, "module:commissions"), barberCharge: can(ctx.entitlements, "module:barber_charge") }} siteUrl={publicEnv().NEXT_PUBLIC_SITE_URL}
      maxBranches={limit(ctx.entitlements, "max_branches")}
      settings={{ commissionMode: settings.commission_mode, barberCanCharge: settings.barber_can_charge, maxActiveTicketsPerPhone: settings.max_active_tickets_per_phone }}
      branches={(branches ?? []).map((b) => ({ id: b.id, name: b.name, address: b.address, active: b.active, qrCheckinEnabled: b.qr_checkin_enabled, displayToken: b.display_token }))} />
  );
}

export default function Page() {
  return (
    <Suspense fallback={<LoadingState className="p-6" />}>
      <Settings />
    </Suspense>
  );
}
