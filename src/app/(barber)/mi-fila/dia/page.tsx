import { Suspense } from "react";
import { EmptyState, LoadingState } from "@/components/states/states";
import { MyDayView } from "@/modules/core/reports/components/my-day-view";
import { LockedFeature } from "@/components/states/locked";
import { requireContext } from "@/modules/core/tenants/context";
import { can } from "@/modules/platform/entitlements";

export const metadata = { title: "Mi día" };

async function Day() {
  const ctx = await requireContext("/mi-fila/dia");
  if (!ctx.staffId) {
    return (
      <main className="flex flex-1 items-center justify-center p-6">
        <EmptyState className="max-w-md" title="Tu usuario no está vinculado a un barbero" description="Para ver el día del equipo usá el panel." />
      </main>
    );
  }
  if (!can(ctx.entitlements, "module:goals")) {
    return (
      <main className="flex flex-1 items-center p-4">
        <LockedFeature className="w-full" isOwner={ctx.role === "owner"} title="Mi día"
          description="Lo que generaste hoy, tus servicios y el avance de tu meta." />
      </main>
    );
  }
  return <MyDayView staffId={ctx.staffId} />;
}

export default function Page() {
  return (
    <Suspense fallback={<LoadingState className="p-4" />}>
      <Day />
    </Suspense>
  );
}
