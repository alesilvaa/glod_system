import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Usa la clave secreta porque, con la protección anti-bots activa, Supabase pide un captcha
 * que acá no existe: lo pide un administrador, no el usuario.
 */
export async function sendRecoveryEmail(email: string, redirectTo: string): Promise<{ ok: boolean; error?: string }> {
  try {
    const { error } = await createAdminClient().auth.resetPasswordForEmail(email, { redirectTo });
    if (!error) return { ok: true };
    return { ok: false, error: error.code?.startsWith("over_") ? "Ya se mandaron varios correos. Esperá unos minutos." : "No se pudo mandar el correo." };
  } catch {
    return { ok: false, error: "Falta configurar SUPABASE_SECRET_KEY en el servidor." };
  }
}
