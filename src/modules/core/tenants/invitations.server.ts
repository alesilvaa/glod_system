import "server-only";

import { createClient as createAnonClient } from "@supabase/supabase-js";
import { publicEnv } from "@/lib/env";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Manda el correo de invitación. Usuario nuevo: invitación de Supabase Auth (requiere clave secreta).
 * Usuario existente: enlace de acceso (magic link). En ambos casos el enlace vuelve a /invitacion/<token>.
 */
export async function sendInvitationEmail(email: string, token: string, userExists: boolean): Promise<{ ok: boolean }> {
  const env = publicEnv();
  const redirectTo = `${env.NEXT_PUBLIC_SITE_URL}/auth/callback?next=${encodeURIComponent(`/invitacion/${token}`)}`;

  if (!userExists) {
    const { error } = await createAdminClient().auth.admin.inviteUserByEmail(email, { redirectTo });
    return { ok: !error };
  }
  // Cliente sin cookies: no toca la sesión del dueño que invita.
  const anon = createAnonClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { error } = await anon.auth.signInWithOtp({ email, options: { shouldCreateUser: false, emailRedirectTo: redirectTo } });
  return { ok: !error };
}
