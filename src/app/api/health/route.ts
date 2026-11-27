import { safePublicEnv } from "@/lib/env";

/** Estado de la app y de la conexión con Supabase (Auth). */
export async function GET() {
  const env = safePublicEnv();
  if (!env.success) return Response.json({ ok: true, supabase: "sin configurar" });

  try {
    const res = await fetch(`${env.data.NEXT_PUBLIC_SUPABASE_URL}/auth/v1/health`, {
      headers: { apikey: env.data.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY },
      cache: "no-store",
      signal: AbortSignal.timeout(3000),
    });
    return Response.json({ ok: true, supabase: res.ok ? "conectado" : `error ${res.status}` });
  } catch {
    return Response.json({ ok: true, supabase: "sin respuesta" });
  }
}
