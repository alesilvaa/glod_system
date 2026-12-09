"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { MessageCircle, Pencil, Ticket, Trash2, UserRound } from "lucide-react";
import { toast } from "sonner";
import { DataTable, FilterSelect, type DataColumn } from "@/components/patterns/data-table";
import { DetailSheet } from "@/components/patterns/detail-sheet";
import { FormDialog } from "@/components/patterns/form-dialog";
import { PageHeader } from "@/components/patterns/page-header";
import { RowActions, type RowAction } from "@/components/patterns/row-actions";
import { StatusBadge } from "@/components/patterns/status-badge";
import { ReasonDialog } from "@/components/reason-dialog";
import { ErrorState, LoadingState } from "@/components/states/states";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatDate, formatDayTime, formatRelative } from "@/lib/dates";
import { formatGs } from "@/lib/money";
import { formatPhone, whatsappLink } from "@/lib/phone";
import { cn } from "@/lib/utils";
import { useCustomer, useCustomerAction, useCustomers } from "../client";
import { recency, SOURCE_LABEL, type CustomerRow } from "../schema";

type Recency = "" | "recent" | "away" | "never";
const field = "h-12 rounded-xl bg-surface-tint px-4 text-body-md";

const STATUS: Record<string, { label: string; tone: "success" | "danger" | "info" | "neutral" }> = {
  waiting: { label: "Esperando", tone: "info" }, called: { label: "Llamado", tone: "info" }, in_service: { label: "En atención", tone: "info" },
  pending_payment: { label: "Falta cobrar", tone: "danger" }, done: { label: "Atendido", tone: "success" },
  cancelled: { label: "Se retiró", tone: "neutral" }, no_show: { label: "No vino", tone: "neutral" },
};

/** Clientes del negocio: tabla, ficha con historial y "Dar número" de un toque. */
export function CustomersView({ orgId, branchId, canForget, canWrite }: {
  orgId: string;
  branchId: string;
  /** Dueño o encargado: pueden borrar los datos de un cliente. */
  canForget: boolean;
  canWrite: boolean;
}) {
  const router = useRouter();
  const q = useCustomers(orgId);
  const action = useCustomerAction();
  const [when, setWhen] = useState<Recency>("");
  const [editing, setEditing] = useState<CustomerRow | "new" | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [forgetting, setForgetting] = useState<CustomerRow | null>(null);
  const all = useMemo(() => q.data ?? [], [q.data]);
  const data = useMemo(() => (when ? all.filter((c) => recency(c) === when) : all), [all, when]);

  const giveNumber = (c: Pick<CustomerRow, "id" | "name">) =>
    action.mutate({ fn: "create_visit", args: { _branch: branchId, _customer_name: "", _customer: c.id } }, {
      onSuccess: (v) => toast.success(`Turno #${(v as { ticket_no: number }).ticket_no} para ${c.name}`, {
        action: { label: "Ver fila", onClick: () => router.push("/mostrador") },
      }),
    });

  const actions = (c: CustomerRow): RowAction[] => [
    { label: "Ver ficha", icon: UserRound, onSelect: () => setOpenId(c.id) },
    { label: "Dar número", icon: Ticket, disabled: !canWrite || action.isPending, onSelect: () => giveNumber(c) },
    { label: "Editar", icon: Pencil, disabled: !canWrite, onSelect: () => setEditing(c) },
    { label: "WhatsApp", icon: MessageCircle, onSelect: () => window.open(whatsappLink(c.phone), "_blank", "noopener") },
    { label: "Borrar datos del cliente", icon: Trash2, destructive: true, hidden: !canForget, onSelect: () => setForgetting(c) },
  ];
  const columns = useMemo<DataColumn<CustomerRow>[]>(() => [
    {
      accessorKey: "name", header: "Cliente", sortFn: "text",
      cell: ({ row }) => (
        <span className="flex flex-col">
          <span>{row.original.name}</span>
          {row.original.notes ? <span className="max-w-72 truncate text-label-sm text-text-muted">{row.original.notes}</span> : null}
        </span>
      ),
    },
    { accessorKey: "phone", header: "Celular", enableSorting: false, cell: ({ getValue }) => <span className="num font-sans tabular-nums">{formatPhone(getValue() as string)}</span>, meta: { className: "w-40" } },
    { accessorKey: "visits", header: "Visitas", meta: { align: "right", className: "w-28" } },
    {
      accessorKey: "last_visit_at", header: "Última visita", sortFn: "datetime", sortUndefined: "last",
      cell: ({ getValue }) => (getValue() ? formatRelative(getValue() as string) : <span className="text-text-muted">Nunca</span>), meta: { className: "w-40" },
    },
    { accessorKey: "usual_staff", header: "Lo atiende", sortUndefined: "last", cell: ({ getValue }) => (getValue() as string | null) ?? <span className="text-text-muted">—</span>, meta: { className: "w-36" } },
    { accessorKey: "spent_gs", header: "Gastó", cell: ({ getValue }) => formatGs(getValue() as number), meta: { align: "right", className: "w-36" } },
    {
      id: "actions", header: () => <span className="sr-only">Acciones</span>, enableSorting: false,
      cell: ({ row }) => <RowActions label={row.original.name} actions={actions(row.original)} />, meta: { className: "w-16 text-right" },
    },
  // eslint-disable-next-line react-hooks/exhaustive-deps -- las acciones leen estado actual al tocarse
  ], [canForget, canWrite, action.isPending]);

  const away = all.filter((c) => recency(c) === "away").length;
  return (
    <main className="mx-auto flex w-full max-w-[1200px] flex-1 flex-col gap-6 p-4 lg:p-8">
      <PageHeader title="Clientes"
        description={q.data ? `${all.length} ${all.length === 1 ? "cliente" : "clientes"}${away ? ` · ${away} no vienen hace más de 30 días` : ""}` : "Quienes dejaron su celular"}
        actions={<Button size="touch" className="bg-surface text-primary hover:bg-surface-tint" disabled={!canWrite} onClick={() => setEditing("new")}>Nuevo cliente</Button>} />
      <DataTable data={data} columns={columns} getRowId={(c) => c.id} label="Clientes" initialSort={[{ id: "last_visit_at", desc: true }]}
        status={q.isPending ? "loading" : q.isError ? "error" : "ready"} onRetry={() => q.refetch()}
        onRowClick={(c) => setOpenId(c.id)} rowLabel={(c) => `Ver ficha de ${c.name}`}
        search={{ placeholder: "Buscar por nombre o celular", text: (c) => `${c.name} ${c.phone} ${formatPhone(c.phone)} ${formatPhone(c.phone).replace(/\s/g, "")} ${c.notes ?? ""}` }}
        toolbar={(
          <FilterSelect label="Última visita" value={when} onChange={(v) => setWhen(v as Recency)} options={[
            { value: "", label: "Todos" }, { value: "recent", label: "Vinieron este mes" },
            { value: "away", label: "Hace más de 30 días" }, { value: "never", label: "Todavía no vinieron" },
          ]} />
        )}
        filtered={when !== ""} onClearFilters={() => setWhen("")}
        mobileRow={(c) => (
          <>
            <span className="text-body-lg">{c.name}</span>
            <span className="text-label-lg text-text-muted">{formatPhone(c.phone)} · {c.visits} {c.visits === 1 ? "visita" : "visitas"}{c.last_visit_at ? ` · ${formatRelative(c.last_visit_at)}` : ""}</span>
          </>
        )}
        mobileActions={(c) => <RowActions label={c.name} actions={actions(c)} />}
        empty={{ title: "Todavía no hay clientes", description: "Cuando des un número con celular, el cliente queda guardado acá. También podés cargarlos a mano.",
          action: <Button size="touch" onClick={() => setEditing("new")}>Nuevo cliente</Button> }} />

      {editing ? <CustomerDialog orgId={orgId} customer={editing === "new" ? null : editing} onClose={() => setEditing(null)}
        onOpenExisting={(id) => { setEditing(null); setOpenId(id); }} /> : null}
      {openId ? (
        <CustomerSheet id={openId} canWrite={canWrite} canForget={canForget} pending={action.isPending} onClose={() => setOpenId(null)}
          onGiveNumber={giveNumber}
          onEdit={(c) => { setOpenId(null); setEditing(c); }}
          onForget={(c) => { setOpenId(null); setForgetting(c); }} />
      ) : null}
      <ReasonDialog key={forgetting?.id ?? "none"} open={forgetting !== null} title="Borrar datos del cliente" placeholder="Ej. Lo pidió por WhatsApp"
        description={forgetting ? `Se borran el nombre, el celular y las notas de ${forgetting.name}. Sus turnos y ventas quedan como «Cliente borrado». No se puede deshacer.` : ""}
        pending={action.isPending} onClose={() => setForgetting(null)}
        onConfirm={(reason) => forgetting && action.mutate({ fn: "forget_customer", args: { _customer: forgetting.id, _reason: reason } }, {
          onSuccess: () => { toast.success("Datos del cliente borrados"); setForgetting(null); },
        })} />
    </main>
  );
}

/** Crear o editar. Si el celular ya es de otro cliente, ofrece abrir su ficha. */
function CustomerDialog({ orgId, customer, onClose, onOpenExisting }: {
  orgId: string;
  customer: CustomerRow | null;
  onClose: () => void;
  onOpenExisting: (id: string) => void;
}) {
  const action = useCustomerAction();
  const [name, setName] = useState(customer?.name ?? "");
  const [phone, setPhone] = useState(formatPhone(customer?.phone));
  const [notes, setNotes] = useState(customer?.notes ?? "");
  const [duplicate, setDuplicate] = useState<{ id: string; message: string } | null>(null);
  const dirty = name !== (customer?.name ?? "") || phone !== formatPhone(customer?.phone) || notes !== (customer?.notes ?? "");

  const submit = () => action.mutate(
    { fn: "save_customer", args: { _org: orgId, _customer: customer?.id, _name: name, _phone: phone, _notes: notes || undefined } },
    {
      onSuccess: () => { toast.success(customer ? "Cliente actualizado" : "Cliente creado"); onClose(); },
      onError: (e: { hint?: string; message: string }) => {
        if (e.hint?.startsWith("duplicate:")) setDuplicate({ id: e.hint.slice("duplicate:".length), message: e.message });
      },
    },
  );

  return (
    <FormDialog open onOpenChange={(o) => !o && onClose()} title={customer ? "Editar cliente" : "Nuevo cliente"}
      description={customer ? customer.name : "El celular es su identificación: no se puede repetir."}
      submitLabel={customer ? "Guardar cambios" : "Crear cliente"} onSubmit={submit} pending={action.isPending} dirty={dirty}
      canSubmit={name.trim().length > 0 && phone.replace(/\D/g, "").length >= 9}>
      <div className="flex flex-col gap-2">
        <Label htmlFor="customer-name" className="text-label-lg">Nombre</Label>
        <Input id="customer-name" autoFocus maxLength={60} className={field} value={name} onChange={(e) => setName(e.target.value)} placeholder="Julio Benítez" />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="customer-phone" className="text-label-lg">Celular</Label>
        <Input id="customer-phone" type="tel" inputMode="tel" className={field} value={phone}
          onChange={(e) => { setPhone(e.target.value); setDuplicate(null); }} placeholder="0981 123 456" />
        {duplicate ? (
          <p role="alert" className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-danger-bg px-4 py-2 text-label-lg text-on-danger-bg">
            {duplicate.message}.
            <Button type="button" variant="ghost" size="touch" onClick={() => onOpenExisting(duplicate.id)}>Ver ese cliente</Button>
          </p>
        ) : null}
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="customer-notes" className="text-label-lg">Notas (opcional)</Label>
        <textarea id="customer-notes" rows={3} maxLength={500} value={notes} onChange={(e) => setNotes(e.target.value)}
          placeholder="Corte 2 a los costados, alérgico a…" className="w-full rounded-xl border border-input bg-surface-tint p-3 text-body-md" />
      </div>
    </FormDialog>
  );
}

/** Ficha: datos, números y el historial de visitas. */
function CustomerSheet({ id, canWrite, canForget, pending, onClose, onGiveNumber, onEdit, onForget }: {
  id: string;
  canWrite: boolean;
  canForget: boolean;
  pending: boolean;
  onClose: () => void;
  onGiveNumber: (c: CustomerRow) => void;
  onEdit: (c: CustomerRow) => void;
  onForget: (c: CustomerRow) => void;
}) {
  const q = useCustomer(id);
  const c = q.data;
  return (
    <DetailSheet open onOpenChange={(o) => !o && onClose()} title={c?.name ?? "Cliente"}
      description={c ? `${formatPhone(c.phone)} · cliente desde ${formatDate(c.created_at)} · ${SOURCE_LABEL[c.source]}` : undefined}
      actions={c ? (
        <>
          <Button size="touch" disabled={!canWrite || pending} onClick={() => onGiveNumber(c)}><Ticket /> Dar número</Button>
          <Button size="touch" variant="secondary" disabled={!canWrite} onClick={() => onEdit(c)}><Pencil /> Editar</Button>
          <a href={whatsappLink(c.phone)} target="_blank" rel="noopener noreferrer" className={buttonVariants({ size: "touch", variant: "secondary" })}>
            <MessageCircle /> WhatsApp
          </a>
        </>
      ) : null}>
      {q.isPending ? <LoadingState rows={3} /> : q.isError || !c ? <ErrorState onRetry={() => q.refetch()} /> : (
        <>
          <dl className="grid grid-cols-2 gap-3">
            {[["Visitas", String(c.visits)], ["Gastó", formatGs(c.spent_gs)],
              ["Última visita", c.last_visit_at ? formatRelative(c.last_visit_at) : "Nunca"], ["Lo atiende", c.usual_staff ?? "—"]].map(([k, v]) => (
              <div key={k} className="rounded-xl bg-surface-tint p-3"><dt className="text-label-sm text-text-muted">{k}</dt><dd className="num text-headline-sm">{v}</dd></div>
            ))}
          </dl>
          {c.notes ? <p className="rounded-xl bg-neutral-bg px-4 py-3 text-body-md whitespace-pre-wrap"><span className="text-text-muted">Notas: </span>{c.notes}</p> : null}
          <h3 className="text-label-lg text-text-muted">Historial</h3>
          {c.history.length === 0 ? <p className="text-body-md text-text-muted">Todavía no vino.</p> : (
            <ol aria-label="Historial de visitas" className="flex flex-col divide-y divide-border-subtle">
              {c.history.map((h) => (
                <li key={h.id} className="flex items-start justify-between gap-3 py-3">
                  <span className="flex min-w-0 flex-col">
                    <span className="text-body-md">{h.items.length ? h.items.join(", ") : `Turno #${h.ticket_no}`}</span>
                    <span className="text-label-sm text-text-muted">
                      {formatDayTime(h.created_at)} · {h.branch}{h.served_by ? ` · ${h.served_by}` : ""}
                    </span>
                  </span>
                  <span className="flex shrink-0 flex-col items-end gap-1">
                    {h.total_gs !== null ? <span className="num text-headline-sm">{formatGs(h.total_gs)}</span> : null}
                    {h.status !== "done" ? <StatusBadge tone={STATUS[h.status].tone}>{STATUS[h.status].label}</StatusBadge> : null}
                  </span>
                </li>
              ))}
            </ol>
          )}
          {canForget ? (
            <Button variant="ghost" size="touch" className={cn("self-start text-danger")} onClick={() => onForget(c)}>
              <Trash2 /> Borrar datos del cliente
            </Button>
          ) : null}
        </>
      )}
    </DetailSheet>
  );
}
