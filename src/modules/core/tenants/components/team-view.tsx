"use client";

import { useState, useTransition } from "react";
import { Mail, RotateCw, Trash2, UserPlus, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatDate } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { ROLE_LABELS, type MemberRole } from "../roles";
import { changeRole, inviteMember, removeMember, revokeInvitation } from "../team-actions";

export type Member = {
  id: string; user_id: string; role: MemberRole; branch_ids: string[] | null; email: string; name: string | null;
  staff: { id: string; name: string } | null; is_me: boolean;
};
export type Invitation = { id: string; email: string; role: MemberRole; created_at: string; expires_at: string; branch_ids: string[] | null; staff_id: string | null };

const ROLE_HELP: Record<Exclude<MemberRole, "owner">, string> = {
  manager: "Todo el negocio menos plan y usuarios.",
  reception: "Fila, cobro y caja de su sucursal.",
  barber: "Su fila y su día desde el celular.",
};

const selectClass = "h-12 w-full rounded-xl border border-input bg-surface-tint px-3 text-body-md";

export function TeamView({ members, invitations, branches, unlinkedStaff, isOwner, managerAllowed }: {
  members: Member[];
  invitations: Invitation[];
  branches: { id: string; name: string }[];
  unlinkedStaff: { id: string; name: string; branchId: string }[];
  isOwner: boolean;
  /** Rol encargado (plan Pro). */
  managerAllowed: boolean;
}) {
  const [pending, start] = useTransition();
  const run = (fn: () => Promise<{ ok: boolean; error?: string; message?: string }>, okMsg?: string) =>
    start(async () => {
      const r = await fn();
      if (r.ok) toast.success(r.message ?? okMsg ?? "Listo");
      else toast.error(r.error ?? "No pudimos completar la acción.");
    });
  const branchName = (ids: string[] | null) => (ids?.length ? ids.map((id) => branches.find((b) => b.id === id)?.name).filter(Boolean).join(", ") : "Todas las sucursales");

  return (
    <main className="mx-auto flex w-full max-w-[1200px] flex-1 flex-col gap-6 p-4 pb-24 lg:p-8">
      <header>
        <h1 className="font-display text-headline-lg uppercase">Usuarios y permisos</h1>
        <p className="text-body-md text-on-blue-muted">Quién entra a Glød y qué puede hacer.</p>
      </header>

      {isOwner ? <InviteForm branches={branches} unlinkedStaff={unlinkedStaff} pending={pending} run={run} managerAllowed={managerAllowed} /> : null}

      <section aria-labelledby="equipo-title" className="flex flex-col gap-3 rounded-2xl bg-surface p-5 text-text-main">
        <h2 id="equipo-title" className="font-display text-headline-md uppercase">Equipo ({members.length})</h2>
        <ul className="divide-y divide-border-subtle">
          {members.map((m) => (
            <li key={m.id} className="flex flex-wrap items-center gap-3 py-3">
              <div className="flex min-w-0 flex-1 flex-col">
                <span className="truncate text-body-lg">{m.name ?? m.email}{m.is_me ? " (vos)" : ""}</span>
                <span className="truncate text-label-sm text-text-muted">
                  {m.email} · {branchName(m.branch_ids)}{m.staff ? ` · Barbero: ${m.staff.name}` : ""}
                </span>
              </div>
              {isOwner && !m.is_me && m.role !== "owner" ? (
                <>
                  <select aria-label={`Rol de ${m.email}`} className={cn(selectClass, "w-40")} value={m.role} disabled={pending}
                    onChange={(e) => run(() => changeRole(m.id, e.target.value as MemberRole, m.branch_ids), "Rol actualizado")}>
                    {(["manager", "reception", "barber"] as const).map((r) => (
                      <option key={r} value={r} disabled={r === "manager" && !managerAllowed}>{ROLE_LABELS[r]}{r === "manager" && !managerAllowed ? " (plan Pro)" : ""}</option>
                    ))}
                  </select>
                  <Button variant="ghost" size="icon-touch" aria-label={`Quitar a ${m.email}`} disabled={pending}
                    onClick={() => confirm(`¿Quitar a ${m.email} del equipo? Va a dejar de entrar a Glød.`) && run(() => removeMember(m.id), "Quitado del equipo")}>
                    <Trash2 />
                  </Button>
                </>
              ) : (
                <span className="rounded-full bg-info-bg px-3 py-1 text-label-sm text-on-info-bg">{ROLE_LABELS[m.role]}</span>
              )}
            </li>
          ))}
        </ul>
      </section>

      {isOwner && invitations.length > 0 ? (
        <section aria-labelledby="pendientes-title" className="flex flex-col gap-3 rounded-2xl bg-surface p-5 text-text-main">
          <h2 id="pendientes-title" className="font-display text-headline-md uppercase">Invitaciones pendientes</h2>
          <ul className="divide-y divide-border-subtle">
            {invitations.map((i) => (
              <li key={i.id} className="flex flex-wrap items-center gap-3 py-3">
                <Mail className="size-5 text-text-muted" strokeWidth={1.75} />
                <div className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate text-body-md">{i.email}</span>
                  <span className="text-label-sm text-text-muted">{ROLE_LABELS[i.role]} · vence el {formatDate(i.expires_at)}</span>
                </div>
                <Button variant="secondary" size="touch" disabled={pending}
                  onClick={() => run(() => inviteMember({ email: i.email, role: i.role as "manager", branchIds: i.branch_ids, staffId: i.staff_id }))}>
                  <RotateCw strokeWidth={1.75} /> Reenviar
                </Button>
                <Button variant="ghost" size="icon-touch" aria-label={`Anular invitación de ${i.email}`} disabled={pending}
                  onClick={() => run(() => revokeInvitation(i.id), "Invitación anulada")}>
                  <X />
                </Button>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </main>
  );
}

function InviteForm({ branches, unlinkedStaff, pending, run, managerAllowed }: {
  managerAllowed: boolean;
  branches: { id: string; name: string }[];
  unlinkedStaff: { id: string; name: string; branchId: string }[];
  pending: boolean;
  run: (fn: () => Promise<{ ok: boolean; error?: string; message?: string }>, okMsg?: string) => void;
}) {
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<"manager" | "reception" | "barber">("barber");
  const [branchId, setBranchId] = useState(branches[0]?.id ?? "");
  const [staffId, setStaffId] = useState("");
  const staffOptions = unlinkedStaff.filter((s) => s.branchId === branchId);

  return (
    <section aria-labelledby="invitar-title" className="flex flex-col gap-4 rounded-2xl bg-surface p-5 text-text-main">
      <h2 id="invitar-title" className="flex items-center gap-2 font-display text-headline-md uppercase"><UserPlus className="size-5" /> Invitar</h2>
      <form className="grid gap-4 lg:grid-cols-4" onSubmit={(e) => {
        e.preventDefault();
        run(async () => {
          const r = await inviteMember({ email, role, branchIds: role === "manager" ? null : [branchId], staffId: role === "barber" && staffId ? staffId : null });
          if (r.ok) { setEmail(""); setStaffId(""); }
          return r;
        });
      }}>
        <div className="flex flex-col gap-2 lg:col-span-2">
          <Label htmlFor="invite-email" className="text-label-lg">Correo</Label>
          <Input id="invite-email" type="email" inputMode="email" autoComplete="off" required value={email} onChange={(e) => setEmail(e.target.value)}
            placeholder="nombre@correo.com" className="h-12 rounded-xl bg-surface-tint px-4 text-body-md" />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="invite-role" className="text-label-lg">Rol</Label>
          <select id="invite-role" className={selectClass} value={role} onChange={(e) => setRole(e.target.value as typeof role)}>
            {(["barber", "reception", "manager"] as const).map((r) => (
              <option key={r} value={r} disabled={r === "manager" && !managerAllowed}>{ROLE_LABELS[r]}{r === "manager" && !managerAllowed ? " (plan Pro)" : ""}</option>
            ))}
          </select>
        </div>
        {role !== "manager" ? (
          <div className="flex flex-col gap-2">
            <Label htmlFor="invite-branch" className="text-label-lg">Sucursal</Label>
            <select id="invite-branch" className={selectClass} value={branchId} onChange={(e) => { setBranchId(e.target.value); setStaffId(""); }}>
              {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
          </div>
        ) : null}
        {role === "barber" && staffOptions.length > 0 ? (
          <div className="flex flex-col gap-2 lg:col-span-2">
            <Label htmlFor="invite-staff" className="text-label-lg">Es el barbero…</Label>
            <select id="invite-staff" className={selectClass} value={staffId} onChange={(e) => setStaffId(e.target.value)}>
              <option value="">(se vincula después)</option>
              {staffOptions.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </div>
        ) : null}
        <p className="text-label-sm text-text-muted lg:col-span-4">{ROLE_HELP[role]} Le llega un correo con el enlace (vence en 7 días).</p>
        <Button type="submit" size="touch-lg" className="lg:col-span-1" disabled={pending || !email}>Mandar invitación</Button>
      </form>
    </section>
  );
}
