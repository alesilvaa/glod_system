import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { safePublicEnv } from "@/lib/env";

/** Refresca la sesión de Supabase en cada request (cookies). No decide permisos: eso es RLS/RPC. */
export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });
  const parsed = safePublicEnv();
  if (!parsed.success) {
    // Sin Supabase configurado (p. ej. recién clonado): la app pública sigue andando.
    if (process.env.NODE_ENV !== "production") return response;
    throw new Error("Faltan variables de Supabase");
  }
  const env = parsed.data;

  const supabase = createServerClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of cookiesToSet) response.cookies.set(name, value, options);
      },
    },
  });

  // No poner código entre createServerClient y getClaims(): puede cerrar sesiones al azar.
  await supabase.auth.getClaims();

  return response;
}
