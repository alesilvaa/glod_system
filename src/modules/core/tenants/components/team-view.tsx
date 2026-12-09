"use client";

import { useMemo, useState, useTransition } from "react";
import { Copy, Mail, MessageCircle, Pencil, RotateCw, UserMinus, UserPlus, X } from "lucide-react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/patterns/confirm-dialog";
import { DataTable, FilterSelect, type DataColumn } from "@/components/patterns/data-table";
import { FormDialog } from "@/components/patterns/form-dialog";
import { PageHeader } from "@/components/patterns/page-header";
import { RowActions, type RowAction } from "@/components/patterns/row-actions";
import { StatusBadge } from "@/components/patterns/status-badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatDate, formatRelative } from "@/lib/dates";
import { Initials } from "@/modules/core/catalog/components/ui-bits";
import { ROLE_LABELS, type MemberRole } from "../roles";
import { inviteMember, removeMember, revokeInvitation, saveMember } from "../team-actions";

export type Member = {
  id: string; user_id: string; role: MemberRole; branch_ids: string[] | null; email: string; name: string | null;
  member_since: string; last_sign_in_at: string | null;
  staff: { id: string; name: string; branch_id: string } | null; is_me: boolean;
};
export type Invitation = { id: string; email: string; role: MemberRole; created_at: string; expires_at: string; branch_ids: string[] | null; staff_id: string | null; token: string };
export type StaffOption = { id: string; name: string; branchId: string; userId: string | null };
type Branch = { id: string; name: string };

const ROLE_HELP: Record<MemberRole, string> = {
  owner: "Todo, incluido el plan, la configuración y los usuarios.",
  manager: "Opera el local: fila, cobro, caja, clientes, ventas, stock y equipo; el resumen del día. Sin precios, comisiones, metas, reportes de semana o mes ni configuración.",
  reception: "Fila, cobro y caja de sus sucursales.",
  barber: "Su fila y su día desde el celular.",
};
const ROLES = ["owner", "manager", "reception", "barber"] as const;
const selectClass = "h-12 w-full rounded-xl border border-input bg-surface-tint px-3 text-body-md";
type Result = { ok: boolean; error?: string; message?: string };
const displayName = (m: Member) => m.name ?? m.email;

/** Usuarios del negocio: tabla, ficha en ventana para cambiar el acceso e invitaciones pendientes. */
/** Texto para mandar la invitación por WhatsApp (el correo puede no llegar o no leerse). */
export function invitationMessage(orgName: string, email: string, link: string) {
  return `Hola! Te invité a ${orgName} en Glød. Entrá con tu correo ${email} desde este enlace: ${link}`;
}

export function TeamView({ members, invitations, branches, staff, isOwner, managerAllowed, orgName, siteUrl }: {
  orgName: string;
  /** Para armar el enlace de cada invitación. */
  siteUrl: string;
  members: Member[];
  invitations: Invitation[];
  branches: Branch[];
  staff: StaffOption[];
  isOwner: boolean;
  /** Rol encargado (plan Pro). */
  managerAllowed: boolean;
}) {
  const [pending, start] = useTransition();
  const [roleFilter, setRoleFilter] = useState<MemberRole | "">("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [inviting, setInviting] = useState(false);
  const [removing, setRemoving] = useState<Member | null>(null);
  const run = (fn: () => Promise<Result>, after?: () => void) =>
    start(async () => {
      const r = await fn();
      if (r.ok) { toast.success(r.message ?? "Listo"); after?.(); } else toast.error(r.error ?? "No pudimos completar la acción.");
    });
  const branchNames = (ids: string[] | null) =>
    ids?.length ? ids.map((id) => branches.find((b) => b.id === id)?.name).filter(Boolean).join(", ") : "Todas las sucursales";
  const canRemove = (m: Member) => isOwner && !m.is_me && m.role !== "owner";

  const data = useMemo(() => (roleFilter ? members.filter((m) => m.role === roleFilter) : members), [members, roleFilter]);
  const editing = editingId ? members.find((m) => m.id === editingId) ?? null : null;
  const count = (r: MemberRole) => members.filter((m) => m.role === r).length;

  const actions = (m: Member): RowAction[] => [
    { label: canRemove(m) ? "Cambiar acceso" : "Ver ficha", icon: Pencil, onSelect: () => setEditingId(m.id) },
    { label: "Quitar del equipo", icon: UserMinus, destructive: true, hidden: !canRemove(m), disabled: pending, onSelect: () => setRemoving(m) },
  ];
  const columns = useMemo<DataColumn<Member>[]>(() => [
    {
      id: "name", header: "Persona", accessorFn: displayName, sortFn: "text",
      cell: ({ row }) => (
        <span className="flex items-center gap-3">
          <Initials name={displayName(row.original)} url={null} size={36} />
          <span className="flex min-w-0 flex-col">
            <span>{displayName(row.original)}{row.original.is_me ? " (vos)" : ""}</span>
            {row.original.name ? <span className="max-w-64 truncate text-label-sm text-text-muted">{row.original.email}</span> : null}
          </span>
        </span>
      ),
    },
    {
      accessorKey: "role", header: "Rol", sortFn: (a, b) => ROLES.indexOf(a.original.role) - ROLES.indexOf(b.original.role),
      cell: ({ row }) => <StatusBadge tone={row.original.role === "owner" ? "success" : "info"}>{ROLE_LABELS[row.original.role]}</StatusBadge>,
      meta: { className: "w-32" },
    },
    { id: "branches", header: "Sucursales", accessorFn: (m) => branchNames(m.branch_ids), enableSorting: false },
    {
      id: "staff", header: "Es el barbero", accessorFn: (m) => m.staff?.name ?? "", sortUndefined: "last",
      cell: ({ row }) => row.original.staff?.name ?? <span className="text-text-muted">—</span>, meta: { className: "w-36" },
    },
    {
      accessorKey: "last_sign_in_at", header: "Último ingreso", sortFn: "datetime", sortUndefined: "last",
      cell: ({ getValue }) => (getValue() ? formatRelative(getValue() as string) : <span className="text-text-muted">Nunca</span>), meta: { className: "w-40" },
    },
    {
      id: "actions", header: () => <span className="sr-only">Acciones</span>, enableSorting: false,
      cell: ({ row }) => <RowActions label={displayName(row.original)} actions={actions(row.original)} />, meta: { className: "w-16 text-right" },
    },
  // eslint-disable-next-line react-hooks/exhaustive-deps -- las acciones leen estado actual al tocarse
  ], [branches, isOwner, pending]);

  return (
    <main className="mx-auto flex w-full max-w-[1200px] flex-1 flex-col gap-6 p-4 lg:p-8">
      <PageHeader title="Accesos y permisos" description="Quién entra a Glød, desde dónde y qué puede hacer."
        actions={isOwner ? (
          <Button size="touch" className="bg-surface text-primary hover:bg-surface-tint" onClick={() => setInviting(true)}>
            <UserPlus strokeWidth={1.75} /> Invitar persona
          </Button>
        ) : null} />

      {isOwner && invitations.length > 0 ? (
        <section aria-labelledby="pendientes-title" className="flex flex-col gap-2 rounded-2xl bg-surface p-5 text-text-main">
          <h2 id="pendientes-title" className="font-display text-headline-sm uppercase">Invitaciones pendientes</h2>
          <ul className="divide-y divide-border-subtle">
            {invitations.map((i) => (
              <li key={i.id} className="flex flex-wrap items-center gap-3 py-2">
                <Mail className="size-5 shrink-0 text-text-muted" strokeWidth={1.75} />
                <div className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate text-body-md">{i.email}</span>
                  <span className="text-label-sm text-text-muted">{ROLE_LABELS[i.role]} · {branchNames(i.branch_ids)} · vence el {formatDate(i.expires_at)}</span>
                </div>
                <a className="inline-flex h-12 items-center gap-2 rounded-xl bg-success-bg px-4 text-label-lg text-on-success-bg"
                  href={`https://wa.me/?text=${encodeURIComponent(invitationMessage(orgName, i.email, `${siteUrl}/invitacion/${i.token}`))}`}
                  target="_blank" rel="noopener noreferrer">
                  <MessageCircle className="size-4" strokeWidth={1.75} /> WhatsApp
                </a>
                <Button variant="ghost" size="icon-touch" aria-label={`Copiar enlace de ${i.email}`}
                  onClick={() => navigator.clipboard.writeText(`${siteUrl}/invitacion/${i.token}`).then(() => toast.success("Enlace copiado"))}>
                  <Copy strokeWidth={1.75} />
                </Button>
                <Button variant="ghost" size="touch" disabled={pending}
                  onClick={() => run(() => inviteMember({ email: i.email, role: i.role as "manager", branchIds: i.branch_ids, staffId: i.staff_id }))}>
                  <RotateCw strokeWidth={1.75} /> Reenviar correo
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

      <details className="group rounded-2xl bg-app-bg-elevated px-5 py-3 text-on-app-bg">
        <summary className="flex min-h-10 cursor-pointer items-center text-label-lg">¿Qué puede hacer cada rol?</summary>
        <dl className="mt-2 grid gap-3 pb-2 sm:grid-cols-2">
          {ROLES.map((r) => (
            <div key={r} className="flex flex-col gap-0.5">
              <dt className="text-label-lg font-semibold">{ROLE_LABELS[r]}</dt>
              <dd className="text-label-lg text-on-blue-muted">{ROLE_HELP[r]}</dd>
            </div>
          ))}
        </dl>
      </details>

      <DataTable data={data} total={members.length} columns={columns} getRowId={(m) => m.id} label="Equipo"
        initialSort={[{ id: "role", desc: false }]}
        onRowClick={(m) => setEditingId(m.id)} rowLabel={(m) => `Ver ficha de ${displayName(m)}`}
        search={{ placeholder: "Buscar por nombre o correo", text: (m) => `${m.name ?? ""} ${m.email} ${m.staff?.name ?? ""}` }}
        toolbar={(
          <FilterSelect label="Filtrar por rol" value={roleFilter} onChange={(v) => setRoleFilter(v as MemberRole | "")} options={[
            { value: "", label: `Todos los roles (${members.length})` },
            ...ROLES.filter((r) => count(r) > 0).map((r) => ({ value: r, label: `${ROLE_LABELS[r]} (${count(r)})` })),
          ]} />
        )}
        filtered={roleFilter !== ""} onClearFilters={() => setRoleFilter("")}
        mobileRow={(m) => (
          <span className="flex items-center gap-3">
            <Initials name={displayName(m)} url={null} size={40} />
            <span className="flex min-w-0 flex-col">
              <span className="truncate text-body-lg">{displayName(m)}{m.is_me ? " (vos)" : ""}</span>
              <span className="truncate text-label-lg text-text-muted">{ROLE_LABELS[m.role]} · {branchNames(m.branch_ids)}</span>
            </span>
          </span>
        )}
        mobileActions={(m) => <RowActions label={displayName(m)} actions={actions(m)} />}
        empty={{ title: "Todavía no hay nadie", description: "Invitá a tu equipo para que cada uno entre con su rol." }} />

      {inviting ? (
        <InviteDialog branches={branches} staff={staff} pending={pending} managerAllowed={managerAllowed}
          onClose={() => setInviting(false)} onSubmit={(v) => run(() => inviteMember(v), () => setInviting(false))} />
      ) : null}
      {editing ? (
        <MemberDialog member={editing} branches={branches} staff={staff} isOwner={isOwner} managerAllowed={managerAllowed} pending={pending}
          onClose={() => setEditingId(null)}
          onSave={(v) => run(() => saveMember({ membershipId: editing.id, ...v }), () => setEditingId(null))}
          onRemove={canRemove(editing) ? () => { setEditingId(null); setRemoving(editing); } : undefined} />
      ) : null}
      <ConfirmDialog open={removing !== null} pending={pending} confirmLabel="Sí, quitar"
        title={removing ? `¿Quitar a ${displayName(removing)}?` : ""}
        description="Va a dejar de entrar a Glød en este negocio. Su historial de ventas y turnos se conserva. Lo podés volver a invitar cuando quieras."
        onClose={() => setRemoving(null)}
        onConfirm={() => removing && run(() => removeMember(removing.id), () => setRemoving(null))} />
    </main>
  );
}

function BranchChecks({ branches, value, onChange, disabled }: {
  branches: Branch[]; value: string[]; onChange: (v: string[]) => void; disabled?: boolean;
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

function StaffSelect({ id, value, onChange, staff, currentUserId }: {
  id: string; value: string; onChange: (v: string) => void; staff: StaffOption[]; currentUserId?: string;
}) {
  const options = staff.filter((s) => s.userId === null || s.userId === currentUserId);
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id} className="text-label-lg">Es el barbero…</Label>
      <select id={id} className={selectClass} value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">Ninguno</option>
        {options.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
      </select>
      <p className="text-label-sm text-text-muted">Así ve su fila y su día en el celular.</p>
    </div>
  );
}

const sameSet = (a: string[], b: string[]) => a.length === b.length && a.every((x) => b.includes(x));

/** Ficha de una persona: rol y sucursales (solo el dueño) y su barbero vinculado. */
function MemberDialog({ member, branches, staff, isOwner, managerAllowed, pending, onClose, onSave, onRemove }: {
  member: Member; branches: Branch[]; staff: StaffOption[]; isOwner: boolean; managerAllowed: boolean; pending: boolean;
  onClose: () => void;
  onSave: (v: { role?: MemberRole; branchIds?: string[] | null; staffId?: string | null }) => void;
  /** Solo si se lo puede quitar (dueño, y no es otro dueño ni uno mismo). */
  onRemove?: () => void;
}) {
  const initialBranches = member.branch_ids ?? branches.map((b) => b.id);
  const [role, setRole] = useState<MemberRole>(member.role);
  const [branchIds, setBranchIds] = useState<string[]>(initialBranches);
  const [staffId, setStaffId] = useState(member.staff?.id ?? "");
  const canEditAccess = isOwner && !member.is_me && member.role !== "owner";
  const limited = role === "reception" || role === "barber";
  const dirty = role !== member.role || !sameSet(branchIds, initialBranches) || staffId !== (member.staff?.id ?? "");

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
    <FormDialog open onOpenChange={(o) => !o && onClose()} title={displayName(member)}
      description={`${member.email} · en el equipo desde el ${formatDate(member.member_since)} · último ingreso ${formatRelative(member.last_sign_in_at).toLowerCase()}`}
      submitLabel="Guardar cambios" onSubmit={save} pending={pending} dirty={dirty}
      canSubmit={dirty && !(limited && branchIds.length === 0)}
      footerStart={onRemove ? (
        <Button type="button" variant="ghost" size="touch" className="text-danger hover:bg-danger-bg hover:text-on-danger-bg" disabled={pending} onClick={onRemove}>
          <UserMinus strokeWidth={1.75} /> Quitar del equipo
        </Button>
      ) : null}>
      <RoleSelect id="member-role" value={role} onChange={setRole} managerAllowed={managerAllowed} disabled={!canEditAccess} />
      {limited ? (
        <BranchChecks branches={branches} value={branchIds} onChange={setBranchIds} disabled={!canEditAccess} />
      ) : (
        <p className="rounded-xl bg-surface-tint px-4 py-3 text-label-lg">Accede a todas las sucursales.</p>
      )}
      <StaffSelect id="member-staff" value={staffId} onChange={setStaffId} staff={staff} currentUserId={member.user_id} />
      {!canEditAccess && member.role !== "owner" ? <p className="text-label-sm text-text-muted">Solo el dueño cambia rol y sucursales.</p> : null}
    </FormDialog>
  );
}

function InviteDialog({ branches, staff, pending, managerAllowed, onClose, onSubmit }: {
  branches: Branch[]; staff: StaffOption[]; pending: boolean; managerAllowed: boolean;
  onClose: () => void;
  onSubmit: (v: { email: string; role: "manager" | "reception" | "barber"; branchIds: string[] | null; staffId: string | null }) => void;
}) {
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<MemberRole>("barber");
  const [branchIds, setBranchIds] = useState<string[]>(branches.slice(0, 1).map((b) => b.id));
  const [staffId, setStaffId] = useState("");
  const limited = role === "reception" || role === "barber";
  return (
    <FormDialog open onOpenChange={(o) => !o && onClose()} title="Invitar persona"
      description="Le llega un correo con el enlace para entrar (vence en 7 días)."
      submitLabel="Mandar invitación" pending={pending} dirty={email.trim() !== ""}
      canSubmit={email.trim() !== "" && !(limited && branchIds.length === 0)}
      onSubmit={() => onSubmit({
        email, role: role as "manager" | "reception" | "barber",
        branchIds: limited && branchIds.length < branches.length ? branchIds : null,
        staffId: role === "barber" && staffId ? staffId : null,
      })}>
      <div className="flex flex-col gap-2">
        <Label htmlFor="invite-email" className="text-label-lg">Correo</Label>
        <Input id="invite-email" type="email" inputMode="email" autoComplete="off" autoFocus value={email} onChange={(e) => setEmail(e.target.value)}
          placeholder="nombre@correo.com" className="h-12 rounded-xl bg-surface-tint px-4 text-body-md" />
      </div>
      <RoleSelect id="invite-role" value={role} onChange={setRole} managerAllowed={managerAllowed} />
      {limited ? <BranchChecks branches={branches} value={branchIds} onChange={setBranchIds} /> : null}
      {role === "barber" ? <StaffSelect id="invite-staff" value={staffId} onChange={setStaffId} staff={staff} /> : null}
    </FormDialog>
  );
}
