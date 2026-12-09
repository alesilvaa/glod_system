import { createClient } from "@/lib/supabase/server";
import { setupStepsSchema } from "../setup";
import type { AppContext } from "../context";
import { SetupChecklist } from "./setup-checklist";

/** "Primeros pasos" para el dueño y el encargado mientras falte alguno. Va dentro de <Suspense>. */
export async function SetupProgress({ ctx }: { ctx: AppContext }) {
  // Armar el negocio es tarea del dueño.
  if (ctx.role !== "owner") return null;
  const { data, error } = await (await createClient()).rpc("get_setup_progress", { _org: ctx.org.id });
  const parsed = setupStepsSchema.safeParse(data);
  // Si no se pudo leer, no estorbamos: es una ayuda, no algo crítico.
  if (error || !parsed.success || Object.values(parsed.data).every(Boolean)) return null;
  return <SetupChecklist orgId={ctx.org.id} steps={parsed.data} />;
}
