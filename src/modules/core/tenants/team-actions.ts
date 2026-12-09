"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { refresh } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { CONTEXT_COOKIE, requireContext } from "./context";
import { sendInvitationEmail } from "./invitations.server";
import { homeFor, type MemberRole } from "./roles";

type Result = { ok: boolean; error?: string; message?: string };

const ERR = (e: { code?: string; message: string }) =>
  e.code === "P0001" ? e.message : e.code === "42501" ? "No tenés permiso para hacer esto." : "No pudimos completar la acción.";

const inviteSchema = z.object({
  email: z.email("Ingresá un correo válido").trim().toLowerCase(),
  role: z.enum(["manager", "reception", "barber"]),
  branchIds: z.array(z.guid()).nullable(),
  staffId: z.guid().nullable(),
});

export async function inviteMember(input: z.input<typeof inviteSchema>): Promise<Result> {
  const parsed = inviteSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const ctx = await requireContext("/panel/equipo");
  const supabase = await createClient();
  const v = parsed.data;
  const { data, error } = await supabase.rpc("create_invitation", {
    _org: ctx.org.id, _email: v.email, _role: v.role,
    _branch_ids: (v.role === "manager" ? null : v.branchIds) as string[], _staff: (v.role === "barber" ? v.staffId : null) as string,
  });
  if (error) return { ok: false, error: ERR(error) };
  const inv = data as { token: string; email: string; user_exists: boolean };
  const sent = await sendInvitationEmail(inv.email, inv.token, inv.user_exists);
  refresh();
  // Si el correo no sale, la invitación igual sirve: se comparte por WhatsApp desde la lista.
  return sent.ok
    ? { ok: true, message: `Invitación enviada a ${inv.email}. También la podés mandar por WhatsApp.` }
    : { ok: true, message: "Invitación creada. El correo no salió: mandala por WhatsApp desde «Invitaciones pendientes»." };
}

export async function revokeInvitation(id: string): Promise<Result> {
  await requireContext("/panel/equipo");
  const supabase = await createClient();
  const { error } = await supabase.rpc("revoke_invitation", { _invitation: id });
  if (error) return { ok: false, error: ERR(error) };
  refresh();
  return { ok: true, message: "Invitación anulada" };
}

export async function changeRole(membershipId: string, role: MemberRole, branchIds: string[] | null): Promise<Result> {
  await requireContext("/panel/equipo");
  const supabase = await createClient();
  const { error } = await supabase.rpc("change_member_role", {
    _membership: membershipId, _role: role, _branch_ids: branchIds as string[],
  });
  if (error) return { ok: false, error: ERR(error) };
  refresh();
  return { ok: true };
}

/** Guarda la ficha de un miembro: rol y sucursales (solo el dueño) y su barbero vinculado. */
export async function saveMember(input: {
  membershipId: string;
  role?: MemberRole;
  branchIds?: string[] | null;
  staffId?: string | null;
}): Promise<Result> {
  await requireContext("/panel/equipo");
  const supabase = await createClient();
  if (input.role !== undefined) {
    if (input.branchIds && input.branchIds.length === 0 && input.role !== "manager") {
      return { ok: false, error: "Elegí al menos una sucursal." };
    }
    const { error } = await supabase.rpc("change_member_role", {
      _membership: input.membershipId, _role: input.role, _branch_ids: (input.branchIds ?? null) as string[],
    });
    if (error) return { ok: false, error: ERR(error) };
  }
  if (input.staffId !== undefined) {
    const { error } = await supabase.rpc("link_member_staff", { _membership: input.membershipId, _staff: input.staffId as string });
    if (error) return { ok: false, error: ERR(error) };
  }
  refresh();
  return { ok: true, message: "Cambios guardados" };
}

export async function removeMember(membershipId: string): Promise<Result> {
  await requireContext("/panel/equipo");
  const supabase = await createClient();
  const { error } = await supabase.rpc("remove_member", { _membership: membershipId });
  if (error) return { ok: false, error: ERR(error) };
  refresh();
  return { ok: true, message: "Quitado del equipo" };
}

/** Aceptar una invitación (opcionalmente creando la contraseña si la cuenta es nueva). */
export async function acceptInvitation(token: string, password: string | null): Promise<Result> {
  const supabase = await createClient();
  if (password !== null) {
    if (password.length < 8) return { ok: false, error: "La contraseña necesita al menos 8 caracteres." };
    const { error } = await supabase.auth.updateUser({ password, data: { password_set: true } });
    if (error) return { ok: false, error: "No pudimos guardar la contraseña." };
  }
  const { data, error } = await supabase.rpc("accept_invitation", { _token: token });
  if (error) return { ok: false, error: ERR(error) };
  const res = data as { org_id: string; branch_id: string; role: MemberRole };
  (await cookies()).set(CONTEXT_COOKIE, `${res.org_id}:${res.branch_id}`, {
    httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 60 * 60 * 24 * 30,
  });
  redirect(homeFor(res.role));
}
