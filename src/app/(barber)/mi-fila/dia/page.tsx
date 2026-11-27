import { Suspense } from "react";
import { EmptyState, LoadingState } from "@/components/states/states";
import { MyDayView } from "@/modules/core/reports/components/my-day-view";
import { requireContext } from "@/modules/core/tenants/context";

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
  return <MyDayView staffId={ctx.staffId} />;
}

export default function Page() {
  return (
    <Suspense fallback={<LoadingState className="p-4" />}>
      <Day />
    </Suspense>
  );
}
