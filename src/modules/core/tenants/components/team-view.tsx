"use client";

import { useMemo, useState, useTransition } from "react";
import { ChevronRight, Mail, RotateCw, Search, UserPlus, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatDate, formatRelative } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { EditorPanel, Initials } from "@/modules/core/catalog/components/ui-bits";
import { ROLE_LABELS, type MemberRole } from "../roles";
import { inviteMember, removeMember, revokeInvitation, saveMember } from "../team-actions";

export type Member = {
  id: string; user_id: string; role: MemberRole; branch_ids: string[] | null; email: string; name: string | null;
  member_since: string; last_sign_in_at: string | null;
  staff: { id: string; name: string; branch_id: string } | null; is_me: boolean;
};
export type Invitation = { id: string; email: string; role: MemberRole; created_at: string; expires_at: string; branch_ids: string[] | null; staff_id: string | null };
export type StaffOption = { id: string; name: string; branchId: string; userId: string | null };

const ROLE_HELP: Record<MemberRole, string> = {
  owner: "Todo, incluido el plan, la configuración y los usuarios.",
  manager: "Todo el negocio menos plan, configuración y usuarios.",
  reception: "Fila, cobro y caja de sus sucursales.",
  barber: "Su fila y su día desde el celular.",
};
const selectClass = "h-12 w-full rounded-xl border border-input bg-surface-tint px-3 text-body-md";
type Result = { ok: boolean; error?: string; message?: string };

export function TeamView({ members, invitations, branches, staff, isOwner, managerAllowed }: {
  members: Member[];
  invitations: Invitation[];
  branches: { id: string; name: string }[];
  staff: StaffOption[];
  isOwner: boolean;
  /** Rol encargado (plan Pro). */
  managerAllowed: boolean;
}) {
  const [pending, start] = useTransition();
  const [query, setQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState<MemberRole | "all">("all");
  const [selected, setSelected] = useState<string | "invite" | null>(null);
  const run = (fn: () => Promise<Result>, after?: () => void) =>
    start(async () => {
      const r = await fn();
      if (r.ok) { toast.success(r.message ?? "Listo"); after?.(); } else toast.error(r.error ?? "No pudimos completar la acción.");
    });
  const branchNames = (ids: string[] | null) =>
    ids?.length ? ids.map((id) => branches.find((b) => b.id === id)?.name).filter(Boolean).join(", ") : "Todas las sucursales";

  const shown = useMemo(() => members.filter((m) =>
    (roleFilter === "all" || m.role === roleFilter)
    && `${m.name ?? ""} ${m.email}`.toLowerCase().includes(query.trim().toLowerCase())), [members, roleFilter, query]);
  const member = selected && selected !== "invite" ? members.find((m) => m.id === selected) ?? null : null;
  const counts = (r: MemberRole) => members.filter((m) => m.role === r).length;

  return (
    <main className="mx-auto flex w-full max-w-[1200px] flex-1 flex-col gap-6 p-4 pb-24 lg:p-8">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-headline-lg uppercase">Usuarios y permisos</h1>
          <p className="text-body-md text-on-blue-muted">Quién entra a Glød, desde dónde y qué puede hacer.</p>
        </div>
        {isOwner ? (
          <Button size="touch" className="bg-surface text-primary hover:bg-surface-tint" onClick={() => setSelected("invite")}>
            <UserPlus strokeWidth={1.75} /> Invitar persona
          </Button>
        ) : null}
      </header>

      <div className="flex flex-wrap items-center gap-2">
        <label className="relative flex min-w-60 flex-1 items-center">
          <Search className="pointer-events-none absolute left-4 size-4 text-text-muted" />
          <input aria-label="Buscar persona" placeholder="Buscar por nombre o correo" value={query} onChange={(e) => setQuery(e.target.value)}
            className="h-12 w-full rounded-xl bg-surface pl-11 pr-4 text-body-md text-text-main" />
        </label>
        <div role="radiogroup" aria-label="Filtrar por rol" className="flex flex-wrap gap-1 rounded-xl border border-app-border bg-app-bg-elevated p-1">
          {(["all", "owner", "manager", "reception", "barber"] as const).map((r) => (
            <button key={r} type="button" role="radio" aria-checked={roleFilter === r} onClick={() => setRoleFilter(r)}
              className={cn("h-10 rounded-lg px-3 text-label-lg", roleFilter === r ? "bg-surface text-primary" : "text-on-app-bg")}>
              {r === "all" ? `Todos (${members.length})` : `${ROLE_LABELS[r]} (${counts(r)})`}
            </button>
          ))}
        </div>
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_420px]">
        <div className="flex flex-col gap-6">
          <section aria-label="Equipo" className="overflow-hidden rounded-2xl bg-surface text-text-main">
            {shown.length === 0 ? (
              <p className="p-6 text-center text-body-md text-text-muted">Nadie coincide con la búsqueda.</p>
            ) : (
              <ul className="divide-y divide-border-subtle">
                {shown.map((m) => (
                  <li key={m.id}>
                    <button type="button" aria-label={`Ver ficha de ${m.name ?? m.email}`} aria-pressed={selected === m.id}
                      onClick={() => setSelected(m.id)}
                      className={cn("flex min-h-16 w-full items-center gap-4 px-5 py-3 text-left hover:bg-surface-tint",
                        selected === m.id && "bg-surface-tint shadow-[inset_3px_0_0_var(--color-primary)]")}>
                      <Initials name={m.name ?? m.email} url={null} size={44} />
                      <span className="flex min-w-0 flex-1 flex-col">
                        <span className="truncate text-body-lg">{m.name ?? m.email}{m.is_me ? " (vos)" : ""}</span>
                        <span className="truncate text-label-sm text-text-muted">
                          {m.email} · {branchNames(m.branch_ids)}{m.staff ? ` · Barbero: ${m.staff.name}` : ""}
                        </span>
                      </span>
                      <span className="hidden text-label-sm text-text-muted sm:inline">{formatRelative(m.last_sign_in_at)}</span>
                      <span className="rounded-full bg-info-bg px-3 py-1 text-label-sm text-on-info-bg">{ROLE_LABELS[m.role]}</span>
                      <ChevronRight className="size-4 text-text-muted" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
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
                      <span className="text-label-sm text-text-muted">{ROLE_LABELS[i.role]} · {branchNames(i.branch_ids)} · vence el {formatDate(i.expires_at)}</span>
                    </div>
                    <Button variant="secondary" size="touch" disabled={pending}
                      onClick={() => run(() => inviteMember({ email: i.email, role: i.role as "manager", branchIds: i.branch_ids, staffId: i.staff_id }))}>
                      <RotateCw strokeWidth={1.75} /> Reenviar
                    </Button>
                    <Button variant="ghost" size="icon-touch" aria-label={`Anular invitación de ${i.email}`} disabled={pending}
                      onClick={() => run(() => revokeInvitation(i.id))}>
                      <X />
                    </Button>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </div>

        <EditorPanel open={selected !== null} onClose={() => setSelected(null)}
          title={selected === "invite" ? "Invitar persona" : member ? (member.name ?? member.email) : ""}
          emptyHint="Elegí a alguien para ver su ficha y cambiar su acceso.">
          {selected === "invite" ? (
            <InviteForm key="invite" branches={branches} staff={staff} pending={pending} managerAllowed={managerAllowed}
              onSubmit={(v) => run(() => inviteMember(v), () => setSelected(null))} />
          ) : member ? (
            <MemberForm key={member.id} member={member} branches={branches} staff={staff} isOwner={isOwner}
              managerAllowed={managerAllowed} pending={pending}
              onSave={(v) => run(() => saveMember({ membershipId: member.id, ...v }))}
              onRemove={() => run(() => removeMember(member.id), () => setSelected(null))} />
          ) : null}
        </EditorPanel>
      </div>
    </main>
  );
}

function BranchChecks({ branches, value, onChange, disabled }: {
  branches: { id: string; name: string }[]; value: string[]; onChange: (v: string[]) => void; disabled?: boolean;
}) {
  return (
    <fieldset className="flex flex-col gap-2" disabled={disabled}>
      <legend className="mb-1 text-label-lg">Sucursales donde trabaja</legend>
      {branches.map((b) => (
        <label key={b.id} className="flex min-h-12 items-center gap-3 rounded-xl bg-surface-tint px-4">
          <input type="checkbox" className="size-5 accent-[var(--color-primary)]" checked={value.includes(b.id)}
            onChange={(e) => onChange(e.target.checked ? [...value, b.id] : value.filter((x) => x !== b.id))} />
          {b.name}
        </label>
      ))}
    </fieldset>
  );
}

function RoleSelect({ id, value, onChange, managerAllowed, disabled }: {
  id: string; value: MemberRole; onChange: (r: MemberRole) => void; managerAllowed: boolean; disabled?: boolean;
}) {
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id} className="text-label-lg">Rol</Label>
      <select id={id} className={selectClass} value={value} disabled={disabled} onChange={(e) => onChange(e.target.value as MemberRole)}>
        {value === "owner" ? <option value="owner">{ROLE_LABELS.owner}</option> : null}
        {(["manager", "reception", "barber"] as const).map((r) => (
          <option key={r} value={r} disabled={r === "manager" && !managerAllowed && value !== "manager"}>
            {ROLE_LABELS[r]}{r === "manager" && !managerAllowed ? " (plan Pro)" : ""}
          </option>
        ))}
      </select>
      <p className="text-label-sm text-text-muted">{ROLE_HELP[value]}</p>
    </div>
  );
}

function StaffSelect({ id, value, onChange, staff, currentUserId, disabled }: {
  id: string; value: string; onChange: (v: string) => void; staff: StaffOption[]; currentUserId?: string; disabled?: boolean;
}) {
  const options = staff.filter((s) => s.userId === null || s.userId === currentUserId);
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id} className="text-label-lg">Es el barbero…</Label>
      <select id={id} className={selectClass} value={value} disabled={disabled} onChange={(e) => onChange(e.target.value)}>
        <option value="">Ninguno</option>
        {options.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
      </select>
      <p className="text-label-sm text-text-muted">Así ve su fila y su día en el celular.</p>
    </div>
  );
}

function MemberForm({ member, branches, staff, isOwner, managerAllowed, pending, onSave, onRemove }: {
  member: Member; branches: { id: string; name: string }[]; staff: StaffOption[]; isOwner: boolean; managerAllowed: boolean;
  pending: boolean;
  onSave: (v: { role?: MemberRole; branchIds?: string[] | null; staffId?: string | null }) => void;
  onRemove: () => void;
}) {
  const [role, setRole] = useState<MemberRole>(member.role);
  const [branchIds, setBranchIds] = useState<string[]>(member.branch_ids ?? branches.map((b) => b.id));
  const [staffId, setStaffId] = useState(member.staff?.id ?? "");
  const [confirmRemove, setConfirmRemove] = useState(false);
  const canEditAccess = isOwner && !member.is_me && member.role !== "owner";
  const limited = role === "reception" || role === "barber";

  function save() {
    const v: { role?: MemberRole; branchIds?: string[] | null; staffId?: string | null } = {};
    if (canEditAccess) {
      v.role = role;
      v.branchIds = limited && branchIds.length < branches.length ? branchIds : null;
    }
    if ((member.staff?.id ?? "") !== staffId) v.staffId = staffId || null;
    onSave(v);
  }

  return (
    <div className="flex flex-col gap-5">
      <dl className="grid grid-cols-2 gap-3 rounded-xl bg-surface-tint p-4 text-label-lg">
        <div className="col-span-2"><dt className="text-label-sm text-text-muted">Correo</dt><dd className="truncate">{member.email}</dd></div>
        <div><dt className="text-label-sm text-text-muted">En el equipo desde</dt><dd>{formatDate(member.member_since)}</dd></div>
        <div><dt className="text-label-sm text-text-muted">Último ingreso</dt><dd>{formatRelative(member.last_sign_in_at)}</dd></div>
      </dl>
      <RoleSelect id="member-role" value={role} onChange={setRole} managerAllowed={managerAllowed} disabled={!canEditAccess} />
      {limited ? (
        <BranchChecks branches={branches} value={branchIds} onChange={setBranchIds} disabled={!canEditAccess} />
      ) : (
        <p className="rounded-xl bg-surface-tint px-4 py-3 text-label-lg">Accede a todas las sucursales.</p>
      )}
      <StaffSelect id="member-staff" value={staffId} onChange={setStaffId} staff={staff} currentUserId={member.user_id} />
      {!canEditAccess && member.role !== "owner" ? <p className="text-label-sm text-text-muted">Solo el dueño cambia rol y sucursales.</p> : null}
      <Button size="touch-lg" disabled={pending || (limited && branchIds.length === 0)} onClick={save}>Guardar cambios</Button>
      {canEditAccess ? (
        <Button variant="destructive" size="touch" disabled={pending} onClick={() => setConfirmRemove(true)}>Quitar del equipo</Button>
      ) : null}
      <Dialog open={confirmRemove} onOpenChange={setConfirmRemove}>
        <DialogContent className="rounded-2xl text-text-main sm:max-w-md">
          <DialogTitle className="font-display text-headline-md uppercase">¿Quitar a {member.name ?? member.email}?</DialogTitle>
          <DialogDescription>Va a dejar de entrar a Glød en este negocio. Su historial de ventas y turnos se conserva. Lo podés volver a invitar cuando quieras.</DialogDescription>
          <div className="flex gap-2">
            <Button variant="destructive" size="touch" onClick={() => { setConfirmRemove(false); onRemove(); }}>Sí, quitar</Button>
            <Button variant="ghost" size="touch" onClick={() => setConfirmRemove(false)}>Cancelar</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function InviteForm({ branches, staff, pending, managerAllowed, onSubmit }: {
  branches: { id: string; name: string }[]; staff: StaffOption[]; pending: boolean; managerAllowed: boolean;
  onSubmit: (v: { email: string; role: "manager" | "reception" | "barber"; branchIds: string[] | null; staffId: string | null }) => void;
}) {
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<MemberRole>("barber");
  const [branchIds, setBranchIds] = useState<string[]>(branches.slice(0, 1).map((b) => b.id));
  const [staffId, setStaffId] = useState("");
  const limited = role === "reception" || role === "barber";
  return (
    <form className="flex flex-col gap-5" onSubmit={(e) => {
      e.preventDefault();
      onSubmit({
        email, role: role as "manager" | "reception" | "barber",
        branchIds: limited && branchIds.length < branches.length ? branchIds : null,
        staffId: role === "barber" && staffId ? staffId : null,
      });
    }}>
      <div className="flex flex-col gap-2">
        <Label htmlFor="invite-email" className="text-label-lg">Correo</Label>
        <Input id="invite-email" type="email" inputMode="email" autoComplete="off" required value={email} onChange={(e) => setEmail(e.target.value)}
          placeholder="nombre@correo.com" className="h-12 rounded-xl bg-surface-tint px-4 text-body-md" />
      </div>
      <RoleSelect id="invite-role" value={role} onChange={setRole} managerAllowed={managerAllowed} />
      {limited ? <BranchChecks branches={branches} value={branchIds} onChange={setBranchIds} /> : null}
      {role === "barber" ? <StaffSelect id="invite-staff" value={staffId} onChange={setStaffId} staff={staff} /> : null}
      <p className="text-label-sm text-text-muted">Le llega un correo con el enlace (vence en 7 días).</p>
      <Button type="submit" size="touch-lg" disabled={pending || !email || (limited && branchIds.length === 0)}>Mandar invitación</Button>
    </form>
  );
}
