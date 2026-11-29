import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { publicEnv } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import { safeNext } from "@/modules/core/tenants";
import { autoSelectBranch } from "@/modules/core/tenants/actions";
import { listAccess } from "@/modules/core/tenants/context";

const ALLOWED_OTP_TYPES = new Set<EmailOtpType>([
  "signup", "invite", "magiclink", "recovery", "email_change", "email",
]);

const DIRECT_FLOW_PREFIXES = ["/nueva-clave", "/invitacion/", "/empezar/"];

function resolveOrigin(request: NextRequest): string {
  if (process.env.NODE_ENV === "production") {
    return new URL(publicEnv().NEXT_PUBLIC_SITE_URL).origin;
  }
  return request.nextUrl.origin;
}

function redirectNoStore(path: string, origin: string) {
  const res = NextResponse.redirect(new URL(path, origin));
  res.headers.set("Cache-Control", "no-store");
  return res;
}

/** Vuelta de OAuth (Google, etc.) y enlaces de correo (confirmación, invitación, recuperar clave). */
export async function GET(request: NextRequest) {
  const url = request.nextUrl;
  const origin = resolveOrigin(request);
  const explicitNext = safeNext(url.searchParams.get("next"));

  // El proveedor OAuth devolvió un error (p. ej. el usuario canceló el acceso con Google).
  if (url.searchParams.get("error")) {
    return redirectNoStore("/ingresar?error=oauth", origin);
  }

  const supabase = await createClient();
  const code = url.searchParams.get("code");
  const tokenHash = url.searchParams.get("token_hash");
  const rawType = url.searchParams.get("type");
  const type = rawType && ALLOWED_OTP_TYPES.has(rawType as EmailOtpType) ? (rawType as EmailOtpType) : null;

  const { error } = code
    ? await supabase.auth.exchangeCodeForSession(code)
    : tokenHash && type
      ? await supabase.auth.verifyOtp({ token_hash: tokenHash, type })
      : { error: new Error("Falta el código") };

  if (error) {
    const isRecovery = type === "recovery" || explicitNext === "/nueva-clave";
    return redirectNoStore(isRecovery ? "/recuperar-clave?error=enlace" : "/ingresar?error=auth", origin);
  }

  // Flujos que no requieren sucursal elegida (nueva clave, aceptar invitación, onboarding).
  if (explicitNext && DIRECT_FLOW_PREFIXES.some((p) => explicitNext === p || explicitNext.startsWith(p))) {
    return redirectNoStore(explicitNext, origin);
  }

  const destination = await autoSelectBranch();
  if (explicitNext) {
    const target = destination === "/elegir-sucursal"
      ? `/elegir-sucursal?next=${encodeURIComponent(explicitNext)}`
      : explicitNext;
    return redirectNoStore(target, origin);
  }

  // Usuario nuevo por OAuth sin ningún negocio todavía → directo a crear su barbería.
  if (destination === "/elegir-sucursal" && (await listAccess()).length === 0) {
    return redirectNoStore("/empezar/negocio", origin);
  }

  return redirectNoStore(destination, origin);
}
