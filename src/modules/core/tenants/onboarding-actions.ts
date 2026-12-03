"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { publicEnv } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import { CONTEXT_COOKIE, requireContext } from "./context";
import type { FormState } from "./auth-actions";

const COOKIE = { httpOnly: true, sameSite: "lax" as const, secure: process.env.NODE_ENV === "production", path: "/", maxAge: 60 * 60 * 24 * 30 };

/** Paso 1: crear la cuenta del dueño. */
export async function signUp(_prev: FormState, formData: FormData): Promise<FormState> {
  const fields = { name: String(formData.get("name") ?? ""), email: String(formData.get("email") ?? "") };
  const parsed = z.object({
    name: z.string().trim().min(2, "Ingresá tu nombre").max(60, "El nombre es demasiado largo"),
    email: z.email("Ingresá un correo válido").trim().toLowerCase(),
    password: z.string().min(8, "La contraseña necesita al menos 8 caracteres").max(128, "La contraseña es demasiado larga"),
  }).safeParse({ ...fields, password: formData.get("password") });
  if (!parsed.success) return { error: parsed.error.issues[0].message, fields };

  const captchaToken = String(formData.get("cf-turnstile-response") ?? "").trim() || undefined;
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      data: { full_name: parsed.data.name },
      emailRedirectTo: `${publicEnv().NEXT_PUBLIC_SITE_URL}/auth/callback?next=/empezar/negocio`,
      ...(captchaToken ? { captchaToken } : {}),
    },
  });
  if (error) {
    const msg = error.code === "user_already_exists" || error.code === "email_exists"
      ? "Ya hay una cuenta con ese correo. Ingresá o recuperá tu clave."
      : error.code === "over_request_rate_limit" || error.code === "over_email_send_rate_limit"
        ? "Demasiados intentos. Esperá un minuto y probá de nuevo."
        : error.code === "captcha_failed"
          ? "No pudimos validar la verificación de seguridad. Probá de nuevo."
          : error.code === "weak_password" ? "La contraseña es muy débil." : "No pudimos crear la cuenta. Probá de nuevo.";
    return { error: msg, fields };
  }
  // Sin confirmación de correo (local) hay sesión al toque; con confirmación, esperamos el mail.
  if (data.session) redirect("/empezar/negocio");
  return { ok: "Te mandamos un correo para confirmar tu cuenta. Abrilo para seguir.", fields };
}

/** Paso 2: crear el negocio (create_organization: sucursal, dueño y 10 días de prueba). */
export async function createBusiness(_prev: FormState, formData: FormData): Promise<FormState> {
  const fields = {
    name: String(formData.get("name") ?? ""), slug: String(formData.get("slug") ?? ""), branch: String(formData.get("branch") ?? ""),
    phone: String(formData.get("phone") ?? ""),
  };
  const parsed = z.object({
    name: z.string().trim().min(2, "Ingresá el nombre del negocio").max(80),
    slug: z.string().trim().toLowerCase().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Usá solo letras, números y guiones").min(3, "Mínimo 3 letras").max(48),
    branch: z.string().trim().min(2, "Ingresá el nombre de la sucursal").max(80),
    phone: z.string().transform((v) => v.replace(/\D/g, "")).pipe(z.string().min(9, "Ingresá tu WhatsApp (ej. 0981 123 456)").max(15)),
  }).safeParse(fields);
  if (!parsed.success) return { error: parsed.error.issues[0].message, fields };

  const supabase = await createClient();
  // Una sola operación: negocio, sucursal, dueño, prueba y celular (sin pasos sueltos que puedan fallar).
  const { data, error } = await supabase.rpc("create_organization", {
    _name: parsed.data.name, _slug: parsed.data.slug, _branch_name: parsed.data.branch, _contact_phone: parsed.data.phone,
  });
  if (error) {
    return { error: error.code === "23505" ? "Esa dirección ya está en uso. Probá otra." : error.code === "P0001" ? error.message : "No pudimos crear el negocio.", fields };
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
