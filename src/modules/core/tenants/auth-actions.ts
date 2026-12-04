"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { publicEnv } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import { autoSelectBranch } from "./actions";
import { startPendingConfirmation } from "./onboarding-actions";
import { safeNext } from "./roles";

export type FormState = {
  error?: string;
  ok?: string;
  fields?: Record<string, string>;
  /** Error de cada campo (se muestra debajo del campo). */
  fieldErrors?: Record<string, string>;
};

const OAUTH_PROVIDERS = ["google"] as const;
export type OAuthProvider = (typeof OAUTH_PROVIDERS)[number];

const emailSchema = z.email("Ingresá un correo válido").trim().toLowerCase();
const passwordSchema = z.string().min(8, "Usá al menos 8 caracteres").max(128, "La contraseña es demasiado larga");

function captchaFrom(formData: FormData): string | undefined {
  const token = String(formData.get("cf-turnstile-response") ?? "").trim();
  return token.length > 0 ? token : undefined;
}

/** Mensajes de Supabase Auth → español. Nunca dice si el correo existe. */
function authErrorMessage(code: string | undefined): string {
  switch (code) {
    case "invalid_credentials":
      return "Correo o contraseña incorrectos.";
    case "email_not_confirmed":
      return "Todavía no confirmaste tu correo. Revisá tu bandeja de entrada.";
    case "over_request_rate_limit":
    case "over_email_send_rate_limit":
      return "Demasiados intentos. Esperá un minuto y probá de nuevo.";
    case "captcha_failed":
      return "No pudimos validar la verificación de seguridad. Probá de nuevo.";
    case "weak_password":
      return "La contraseña es muy débil. Usá al menos 8 caracteres.";
    case "same_password":
      return "La nueva contraseña tiene que ser distinta a la anterior.";
    default:
      return "No pudimos completar la operación. Probá de nuevo.";
  }
}

export async function signIn(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = z
    .object({ email: emailSchema, password: z.string().min(1, "Ingresá tu contraseña").max(128, "La contraseña es demasiado larga") })
    .safeParse({ email: formData.get("email"), password: formData.get("password") });
  const email = String(formData.get("email") ?? "");
  if (!parsed.success) return { error: parsed.error.issues[0].message, fields: { email } };

  const captchaToken = captchaFrom(formData);
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    ...parsed.data,
    options: captchaToken ? { captchaToken } : undefined,
  });
  if (error?.code === "email_not_confirmed") {
    // Se registró pero no confirmó el correo: le mandamos otro código y sigue el registro donde quedó.
    await startPendingConfirmation(parsed.data.email);
    redirect("/empezar/confirmar");
  }
  if (error) return { error: authErrorMessage(error.code), fields: { email } };

  const next = safeNext(String(formData.get("next") ?? ""));
  const destination = await autoSelectBranch();
  // Con destino pedido: ir directo (si eligió sola la sucursal) o pasarlo a "elegir sucursal".
  if (!next) redirect(destination);
  redirect(destination === "/elegir-sucursal" ? `/elegir-sucursal?next=${encodeURIComponent(next)}` : next);
}

/** Inicia flujo OAuth PKCE (p. ej. Google). La autorización vuelve por /auth/callback. */
export async function signInWithOAuth(provider: OAuthProvider, rawNext?: string): Promise<FormState> {
  const parsed = z.enum(OAUTH_PROVIDERS).safeParse(provider);
  if (!parsed.success) return { error: "Proveedor de acceso no soportado." };

  const env = publicEnv();
  const next = safeNext(rawNext);
  const callback = new URL("/auth/callback", env.NEXT_PUBLIC_SITE_URL);
  if (next) callback.searchParams.set("next", next);

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: parsed.data,
    options: {
      redirectTo: callback.toString(),
      queryParams: parsed.data === "google" ? { prompt: "select_account" } : undefined,
    },
  });
  if (error || !data?.url) return { error: "No pudimos iniciar el acceso externo. Probá de nuevo." };

  // Defensa en profundidad: solo redirigir al origen configurado de Supabase Auth.
  const supabaseOrigin = new URL(env.NEXT_PUBLIC_SUPABASE_URL).origin;
  let target: URL;
  try {
    target = new URL(data.url);
  } catch {
    return { error: "No pudimos iniciar el acceso externo." };
  }
  if (target.origin !== supabaseOrigin) {
    return { error: "Dirección de autenticación inválida." };
  }
  redirect(target.toString());
}

export async function requestPasswordReset(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = emailSchema.safeParse(formData.get("email"));
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const captchaToken = captchaFrom(formData);
  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(parsed.data, {
    redirectTo: `${publicEnv().NEXT_PUBLIC_SITE_URL}/auth/callback?next=/nueva-clave`,
    ...(captchaToken ? { captchaToken } : {}),
  });
  if (error && (error.code?.startsWith("over_") || error.code === "captcha_failed")) {
    return { error: authErrorMessage(error.code) };
  }

  // Misma respuesta exista o no el correo.
  return { ok: "Si el correo está registrado, te mandamos un enlace para crear una clave nueva. Revisá tu bandeja (y spam)." };
}

export async function updatePassword(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = z
    .object({
      password: passwordSchema,
      confirm: z.string(),
    })
    .refine((v) => v.password === v.confirm, { message: "Las contraseñas no coinciden" })
    .safeParse({ password: formData.get("password"), confirm: formData.get("confirm") });
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password, data: { password_set: true } });
  if (error) {
    return { error: error.code === "session_not_found" || error.status === 401
      ? "El enlace venció. Pedí uno nuevo desde «Recuperar clave»."
      : authErrorMessage(error.code) };
  }
  redirect(await autoSelectBranch());
}
