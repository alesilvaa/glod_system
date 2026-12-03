import "server-only";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getUser } from "@/modules/core/tenants/context";

/** Cliente de Supabase si el usuario es del equipo de Glød; null si no. Cada RPC vuelve a validarlo. */
export async function adminClient(path: string) {
  if (!(await getUser())) redirect(`/ingresar?next=${encodeURIComponent(path)}`);
  const supabase = await createClient();
  const { data } = await supabase.rpc("bo_is_admin");
  return data ? supabase : null;
}
