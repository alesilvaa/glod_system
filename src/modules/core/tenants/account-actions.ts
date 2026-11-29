"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { refresh } from "next/cache";
import { createClient as createAnonClient } from "@supabase/supabase-js";
import { z } from "zod";
import { publicEnv } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import { CONTEXT_COOKIE, getUser } from "./context";

type Result = { ok: boolean; error?: string; message?: string };

export async function updateMyName(name: string): Promise<Result> {
  const parsed = z.string().trim().min(2, "Mínimo 2 letras").max(60).safeParse(name);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const { error } = await (await createClient()).auth.updateUser({ data: { full_name: parsed.data } });
  if (error) return { ok: false, error: "No pudimos guardar tu nombre." };
  refresh();
  return { ok: true, message: "Nombre actualizado" };
}

/** Cambiar contraseña pidiendo la actual (se verifica con un cliente sin cookies). */
export async function changeMyPassword(input: { current: string; next: string; confirm: string }): Promise<Result> {
  if (input.next.length < 8) return { ok: false, error: "La contraseña nueva necesita al menos 8 caracteres." };
  if (input.next.length > 128) return { ok: false, error: "La contraseña nueva es demasiado larga." };
  if (input.next !== input.confirm) return { ok: false, error: "Las contraseñas nuevas no coinciden." };
  if (input.next === input.current) return { ok: false, error: "La nueva tiene que ser distinta a la actual." };
  const user = await getUser();
  if (!user?.email) return { ok: false, error: "Iniciá sesión de nuevo." };
  const env = publicEnv();
  const check = createAnonClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { error: wrong } = await check.auth.signInWithPassword({ email: user.email, password: input.current });
  if (wrong) return { ok: false, error: "La contraseña actual no es correcta." };
  const { error } = await (await createClient()).auth.updateUser({ password: input.next, data: { password_set: true } });
  if (error) return { ok: false, error: error.code === "weak_password" ? "La contraseña es muy débil." : "No pudimos cambiar la contraseña." };
  return { ok: true, message: "Contraseña cambiada" };
}

/** Crear contraseña por primera vez para cuentas creadas con OAuth (ej. Google). */
export async function setInitialPassword(input: { next: string; confirm: string }): Promise<Result> {
  if (input.next.length < 8) return { ok: false, error: "La contraseña necesita al menos 8 caracteres." };
  if (input.next.length > 128) return { ok: false, error: "La contraseña es demasiado larga." };
  if (input.next !== input.confirm) return { ok: false, error: "Las contraseñas no coinciden." };
  const user = await getUser();
  if (!user) return { ok: false, error: "Iniciá sesión de nuevo." };
  if (user.hasPassword) return { ok: false, error: "Ya tenés una contraseña configurada." };
  const { error } = await (await createClient()).auth.updateUser({ password: input.next, data: { password_set: true } });
  if (error) return { ok: false, error: error.code === "weak_password" ? "La contraseña es muy débil." : "No pudimos crear la contraseña." };
  refresh();
  return { ok: true, message: "Contraseña creada" };
}

export async function leaveOrg(orgId: string): Promise<Result> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("leave_org", { _org: orgId });
  if (error) return { ok: false, error: error.code === "P0001" ? error.message : "No pudimos sacarte de ese negocio." };
  const jar = await cookies();
  if (jar.get(CONTEXT_COOKIE)?.value?.startsWith(`${orgId}:`)) jar.delete(CONTEXT_COOKIE);
  redirect("/cuenta");
}
