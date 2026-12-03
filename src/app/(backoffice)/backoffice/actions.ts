"use server";

import { refresh } from "next/cache";
import { publicEnv } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import { sendRecoveryEmail } from "./recovery.server";

type Result = { ok: boolean; error?: string; message?: string };

/** Le manda a un miembro el correo para crear una clave nueva. La RPC valida que seas administrador y deja registro. */
export async function sendRecovery(membershipId: string): Promise<Result> {
  const { data: email, error } = await (await createClient()).rpc("bo_request_recovery", { _membership: membershipId });
  if (error || !email) return { ok: false, error: error?.code === "42501" ? error.message : "No encontramos a ese usuario." };
  const sent = await sendRecoveryEmail(email, `${publicEnv().NEXT_PUBLIC_SITE_URL}/auth/callback?next=/nueva-clave`);
  refresh();
  return sent.ok ? { ok: true, message: `Le mandamos el correo a ${email}` } : { ok: false, error: sent.error };
}
