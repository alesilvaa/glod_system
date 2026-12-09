"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { publicEnv } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import { CONTEXT_COOKIE, requireContext } from "./context";
import type { FormState } from "./auth-actions";

const COOKIE = { httpOnly: true, sameSite: "lax" as const, secure: process.env.NODE_ENV === "production", path: "/", maxAge: 60 * 60 * 24 * 30 };

/** Correo que espera el código de confirmación (no va en la URL). */
const PENDING_EMAIL = "glod-signup-email";
const PENDING = { ...COOKIE, maxAge: 60 * 60 };

/** Zod → { campo: primer mensaje } para mostrar cada error debajo de su campo. */
function fieldErrors(issues: z.ZodError["issues"]): Record<string, string> {
  const out: Record<string, string> = {};
  for (const i of issues) {
    const key = String(i.path[0] ?? "");
    if (key && !out[key]) out[key] = i.message;
  }
  return out;
}

const confirmRedirect = () => `${publicEnv().NEXT_PUBLIC_SITE_URL}/auth/callback?next=/empezar/negocio`;

/** Paso 1: crear la cuenta del dueño. Si el proyecto pide confirmar el correo, sigue en /empezar/confirmar. */
export async function signUp(_prev: FormState, formData: FormData): Promise<FormState> {
  const fields = { name: String(formData.get("name") ?? ""), email: String(formData.get("email") ?? "") };
  const parsed = z.object({
    name: z.string().trim().min(2, "Ingresá tu nombre").max(60, "El nombre es demasiado largo"),
    email: z.email("Ingresá un correo válido (ej. nombre@gmail.com)").trim().toLowerCase(),
    password: z.string().min(8, "Usá al menos 8 caracteres").max(128, "La contraseña es demasiado larga"),
  }).safeParse({ ...fields, password: formData.get("password") });
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error.issues), fields };

  const captchaToken = String(formData.get("cf-turnstile-response") ?? "").trim() || undefined;
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      data: { full_name: parsed.data.name },
      emailRedirectTo: confirmRedirect(),
      ...(captchaToken ? { captchaToken } : {}),
    },
  });
  // Con confirmación activa, Supabase no da error si el correo ya existe: devuelve un usuario sin identidades.
  const exists = error?.code === "user_already_exists" || error?.code === "email_exists" || (!error && data.user?.identities?.length === 0);
  if (exists) return { fieldErrors: { email: "Ya hay una cuenta con ese correo. Ingresá o recuperá tu clave." }, fields };
  if (error) {
    const msg = error.code === "over_request_rate_limit" || error.code === "over_email_send_rate_limit"
      ? "Demasiados intentos. Esperá un minuto y probá de nuevo."
      : error.code === "captcha_failed"
        ? "No pudimos validar la verificación de seguridad. Probá de nuevo."
        : error.code === "weak_password" ? "La contraseña es muy débil." : "No pudimos crear la cuenta. Probá de nuevo.";
    return { error: msg, fields };
  }
  // Sin confirmación de correo (local) hay sesión al toque; con confirmación, pedimos el código.
  if (data.session) redirect("/empezar/negocio");
  (await cookies()).set(PENDING_EMAIL, parsed.data.email, PENDING);
  redirect("/empezar/confirmar");
}

/** Correo que está esperando confirmar (o null). */
export async function pendingSignupEmail(): Promise<string | null> {
  const value = (await cookies()).get(PENDING_EMAIL)?.value ?? "";
  return z.email().safeParse(value).success ? value : null;
}

/** Desde "Ingresar": la cuenta existe pero falta confirmar el correo → mandamos otro código. */
export async function startPendingConfirmation(email: string): Promise<void> {
  (await cookies()).set(PENDING_EMAIL, email, PENDING);
  await (await createClient()).auth.resend({ type: "signup", email, options: { emailRedirectTo: confirmRedirect() } });
}

/** Paso 1 bis: el código que llegó por correo confirma la cuenta y deja la sesión iniciada. */
export async function verifySignupCode(_prev: FormState, formData: FormData): Promise<FormState> {
  const email = await pendingSignupEmail();
  if (!email) redirect("/empezar");
  const code = String(formData.get("code") ?? "").replace(/\D/g, "");
  if (code.length < 6 || code.length > 8) return { fieldErrors: { code: "Escribí el código que te llegó por correo." }, fields: { code } };

  const { error } = await (await createClient()).auth.verifyOtp({ email, token: code, type: "email" });
  if (error) {
    const msg = error.code === "over_request_rate_limit"
      ? "Demasiados intentos. Esperá un minuto y probá de nuevo."
      : "El código no es correcto o ya venció. Revisalo o pedí uno nuevo.";
    return { fieldErrors: { code: msg }, fields: { code } };
  }
  (await cookies()).delete(PENDING_EMAIL);
  redirect("/empezar/negocio");
}

export async function resendSignupCode(): Promise<{ ok: boolean; error?: string }> {
  const email = await pendingSignupEmail();
  if (!email) return { ok: false, error: "Volvé a escribir tu correo." };
  const { error } = await (await createClient()).auth.resend({ type: "signup", email, options: { emailRedirectTo: confirmRedirect() } });
  if (!error) return { ok: true };
  return {
    ok: false,
    error: error.code?.startsWith("over_") ? "Esperá un minuto antes de pedir otro código." : "No pudimos mandar el código. Probá de nuevo.",
  };
}

/** "Cambiar correo": vuelve al paso 1 con el formulario vacío. */
export async function restartSignup(): Promise<void> {
  (await cookies()).delete(PENDING_EMAIL);
  redirect("/empezar");
}

/** Paso 2: crear el negocio (create_organization: sucursal, dueño y 10 días de prueba). */
export async function createBusiness(_prev: FormState, formData: FormData): Promise<FormState> {
  const fields = {
    name: String(formData.get("name") ?? ""), slug: String(formData.get("slug") ?? ""), branch: String(formData.get("branch") ?? ""),
    phone: String(formData.get("phone") ?? ""), locales: formData.get("locales") === "varios" ? "varios" : "uno",
  };
  const parsed = z.object({
    name: z.string().trim().min(2, "Escribí el nombre de tu barbería").max(80, "Usá hasta 80 letras"),
    slug: z.string().trim().toLowerCase().min(3, "Usá al menos 3 letras").max(48, "Usá hasta 48 letras")
      .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Usá solo letras, números y guiones"),
    // Un solo local: la sucursal se llama "Casa Central" (se cambia en Configuración).
    branch: fields.locales === "varios"
      ? z.string().trim().min(2, "Escribí el nombre de este local").max(80, "Usá hasta 80 letras")
      : z.any().transform(() => "Casa Central"),
    phone: z.string().transform((v) => v.replace(/\D/g, "")).pipe(z.union([
      z.literal(""),
      z.string().min(9, "Revisá el número (ej. 0981 123 456)").max(15, "Revisá el número (ej. 0981 123 456)"),
    ])),
  }).safeParse(fields);
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error.issues), fields };

  const supabase = await createClient();
  // Una sola operación: negocio, sucursal, dueño, prueba y celular (sin pasos sueltos que puedan fallar).
  const { data, error } = await supabase.rpc("create_organization", {
    _name: parsed.data.name, _slug: parsed.data.slug, _branch_name: parsed.data.branch as string,
    ...(parsed.data.phone ? { _contact_phone: parsed.data.phone } : {}),
  });
  if (error) {
    if (error.code === "23505") return { fieldErrors: { slug: "Ese enlace ya lo usa otra barbería. Probá con otro." }, fields };
    return { error: error.code === "P0001" ? error.message : "No pudimos crear tu barbería. Probá de nuevo.", fields };
  }
  const created = data as { org_id: string; branch_id: string };
  (await cookies()).set(CONTEXT_COOKIE, `${created.org_id}:${created.branch_id}`, COOKIE);
  redirect("/empezar/equipo");
}

export async function checkSlug(slug: string): Promise<boolean> {
  const supabase = await createClient();
  const { data } = await supabase.rpc("slug_available", { _slug: slug });
  return data === true;
}

const teamSchema = z.object({
  barbers: z.array(z.string().trim().max(40)).max(10).refine((b) => b.some(Boolean), "Cargá al menos un barbero (si cortás vos, poné tu nombre)"),
  services: z.array(z.object({ name: z.string().trim().min(2).max(60), priceGs: z.number().int().min(0), durationMin: z.number().int().min(5).max(480) })).max(10),
});

/** Paso 3: primeros barberos (al menos uno) y servicios. Reintentar no duplica nada. */
export async function saveStarterTeam(input: z.infer<typeof teamSchema>): Promise<{ ok: boolean; error?: string }> {
  const parsed = teamSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const ctx = await requireContext("/empezar/equipo");
  const { error } = await (await createClient()).rpc("setup_starter_team", {
    _branch: ctx.branch.id,
    _barbers: parsed.data.barbers.filter(Boolean),
    _services: parsed.data.services.map((s) => ({ name: s.name, price_gs: s.priceGs, duration_min: s.durationMin })),
  });
  if (error) return { ok: false, error: error.code === "P0001" || error.code === "42501" ? error.message : "No pudimos guardar. Probá de nuevo." };
  return { ok: true };
}
