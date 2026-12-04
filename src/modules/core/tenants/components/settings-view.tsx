"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Copy, ExternalLink, Pencil, Plus, Power, PowerOff, QrCode, RefreshCw, Tv } from "lucide-react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/patterns/confirm-dialog";
import { DataTable, type DataColumn } from "@/components/patterns/data-table";
import { FormDialog } from "@/components/patterns/form-dialog";
import { PageHeader } from "@/components/patterns/page-header";
import { RowActions, type RowAction } from "@/components/patterns/row-actions";
import { StatusBadge } from "@/components/patterns/status-badge";
import { LockBadge } from "@/components/states/locked";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { regenerateTvLink, saveBranch, saveBusiness, saveSettings } from "../settings-actions";

export type BranchRow = { id: string; name: string; address: string | null; active: boolean; qrCheckinEnabled: boolean; displayToken: string };
type Settings = { commissionMode: "none" | "percentage"; barberCanCharge: boolean; maxActiveTicketsPerPhone: number };
type Result = { ok: boolean; error?: string; message?: string };

const inputClass = "h-12 rounded-xl bg-surface-tint px-4 text-body-md";

function Toggle({ label, help, checked, onChange, locked }: { label: string; help: string; checked: boolean; onChange: (v: boolean) => void; locked?: boolean }) {
  return (
    <label className="flex items-center justify-between gap-4 rounded-xl bg-surface-tint px-4 py-3">
      <span className="flex flex-col">
        <span className="flex items-center gap-2 text-body-md">{label}{locked ? <LockBadge /> : null}</span>
        <span className="text-label-sm text-text-muted">{help}</span>
      </span>
      <Switch checked={checked && !locked} onCheckedChange={onChange} aria-label={label} disabled={locked} />
    </label>
  );
}

const copy = (text: string, message: string) =>
  navigator.clipboard.writeText(text).then(() => toast.success(message), () => toast.error("No pudimos copiar. Copialo a mano."));

/** Configuración del negocio (solo dueño): datos, cómo trabajan y sucursales en tabla con su ventana. */
export function SettingsView({ orgName, contactPhone, slug, siteUrl, settings, branches, maxBranches, features }: {
  orgName: string;
  contactPhone: string | null;
  features: { commissions: boolean; barberCharge: boolean };
  slug: string;
  siteUrl: string;
  settings: Settings;
  branches: BranchRow[];
  maxBranches: number;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [editing, setEditing] = useState<BranchRow | "new" | null>(null);
  const [renewing, setRenewing] = useState<BranchRow | null>(null);
  const run = (fn: () => Promise<Result>, after?: () => void) =>
    start(async () => {
      const r = await fn();
      if (r.ok) { toast.success(r.message ?? "Guardado"); after?.(); } else toast.error(r.error ?? "No pudimos guardar.");
    });
  const activeCount = branches.filter((b) => b.active).length;
  const atLimit = activeCount >= maxBranches;
  const tvUrl = (b: BranchRow) => `${siteUrl}/tv/${b.displayToken}`;
  const toggleActive = (b: BranchRow) =>
    run(() => saveBranch({ id: b.id, name: b.name, address: b.address ?? "", qrCheckinEnabled: b.qrCheckinEnabled, active: !b.active })
      .then((r) => (r.ok ? { ...r, message: b.active ? `${b.name} desactivada` : `${b.name} activada` } : r)));

  const actions = (b: BranchRow): RowAction[] => [
    { label: "Editar", icon: Pencil, onSelect: () => setEditing(b) },
    { label: "Cartel QR para imprimir", icon: QrCode, onSelect: () => router.push(`/panel/qr?sucursal=${b.id}`) },
    { label: "Abrir pantalla TV", icon: Tv, onSelect: () => window.open(`/tv/${b.displayToken}`, "_blank", "noopener") },
    { label: "Copiar enlace de TV", icon: Copy, onSelect: () => copy(tvUrl(b), "Enlace de TV copiado") },
    { label: "Renovar enlace de TV", icon: RefreshCw, disabled: pending, onSelect: () => setRenewing(b) },
    b.active
      ? { label: "Desactivar", icon: PowerOff, destructive: true, disabled: pending || activeCount <= 1, onSelect: () => toggleActive(b) }
      : { label: "Activar", icon: Power, disabled: pending || atLimit, onSelect: () => toggleActive(b) },
  ];
  const columns = useMemo<DataColumn<BranchRow>[]>(() => [
    {
      accessorKey: "name", header: "Sucursal", sortFn: "text",
      cell: ({ row }) => (
        <span className="flex flex-col">
          <span>{row.original.name}</span>
          <span className="max-w-72 truncate text-label-sm text-text-muted">{row.original.address ?? "Sin dirección"}</span>
        </span>
      ),
    },
    {
      accessorKey: "active", header: "Estado",
      cell: ({ row }) => (row.original.active ? <StatusBadge tone="success">Activa</StatusBadge> : <StatusBadge tone="neutral">Inactiva</StatusBadge>),
      meta: { className: "w-32" },
    },
    {
      accessorKey: "qrCheckinEnabled", header: "Número por QR",
      cell: ({ row }) => (row.original.qrCheckinEnabled ? <StatusBadge tone="info">Activado</StatusBadge> : <StatusBadge tone="neutral">Apagado</StatusBadge>),
      meta: { className: "w-40" },
    },
    {
      id: "tv", header: "Pantalla TV", enableSorting: false,
      cell: ({ row }) => (
        <span className="flex items-center gap-1">
          <Button variant="ghost" size="touch" aria-label={`Copiar enlace de TV de ${row.original.name}`} onClick={() => copy(tvUrl(row.original), "Enlace de TV copiado")}>
            <Copy /> Copiar enlace
          </Button>
          <a href={`/tv/${row.original.displayToken}`} target="_blank" rel="noopener noreferrer" aria-label={`Abrir pantalla TV de ${row.original.name}`}
            className="flex size-12 items-center justify-center rounded-xl text-primary hover:bg-surface-tint">
            <ExternalLink className="size-4" />
          </a>
        </span>
      ),
      meta: { className: "w-56" },
    },
    {
      id: "actions", header: () => <span className="sr-only">Acciones</span>, enableSorting: false,
      cell: ({ row }) => <RowActions label={row.original.name} actions={actions(row.original)} />, meta: { className: "w-16 text-right" },
    },
  // eslint-disable-next-line react-hooks/exhaustive-deps -- las acciones leen estado actual al tocarse
  ], [pending, activeCount, atLimit, siteUrl]);

  return (
    <main className="mx-auto flex w-full max-w-[1200px] flex-1 flex-col gap-6 p-4 lg:p-8">
      <PageHeader title="Configuración" description="Tu negocio, sus sucursales y cómo trabajan." />

      <div className="grid items-start gap-6 lg:grid-cols-2">
        <BusinessCard key={`${orgName}|${contactPhone}`} orgName={orgName} contactPhone={contactPhone} clientUrl={`${siteUrl}/b/${slug}`}
          pending={pending} onSave={(v) => run(() => saveBusiness(v))} />
        <WorkCard key={JSON.stringify(settings)} settings={settings} features={features} pending={pending} onSave={(v) => run(() => saveSettings(v))} />
      </div>

      <section aria-labelledby="sucursales-title" className="flex flex-col gap-3">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 id="sucursales-title" className="font-display text-headline-md uppercase">Sucursales</h2>
            <p className="text-body-md text-on-blue-muted">
              {activeCount} de {Number.isFinite(maxBranches) ? maxBranches : "∞"} activas en tu plan
              {atLimit ? <> · <Link href="/panel/plan" className="underline underline-offset-4 hover:text-on-app-bg">Cambiá de plan para sumar más</Link></> : null}
            </p>
          </div>
          <Button size="touch" className="bg-surface text-primary hover:bg-surface-tint" disabled={atLimit} onClick={() => setEditing("new")}>
            <Plus /> Agregar sucursal
          </Button>
        </div>
        <DataTable data={branches} columns={columns} getRowId={(b) => b.id} label="Sucursales"
          onRowClick={(b) => setEditing(b)} rowLabel={(b) => `Editar ${b.name}`}
          rowClassName={(b) => (b.active ? undefined : "text-text-muted")}
          mobileRow={(b) => (
            <>
              <span className="text-body-lg">{b.name}{b.active ? "" : " (inactiva)"}</span>
              <span className="truncate text-label-lg text-text-muted">{b.address ?? "Sin dirección"} · QR {b.qrCheckinEnabled ? "activado" : "apagado"}</span>
            </>
          )}
          mobileActions={(b) => <RowActions label={b.name} actions={actions(b)} />}
          empty={{ title: "Todavía no hay sucursales" }} />
      </section>

      {editing ? (
        <BranchDialog branch={editing === "new" ? null : editing} pending={pending} onClose={() => setEditing(null)}
          onSave={(v) => run(() => saveBranch(v), () => setEditing(null))} />
      ) : null}
      <ConfirmDialog open={renewing !== null} pending={pending} confirmLabel="Renovar enlace" destructive={false}
        title="Renovar enlace de TV"
        description={renewing ? `El enlace actual de la TV de ${renewing.name} va a dejar de funcionar. Después tenés que abrir el nuevo en la TV.` : ""}
        onClose={() => setRenewing(null)}
        onConfirm={() => renewing && run(() => regenerateTvLink(renewing.id), () => setRenewing(null))} />
    </main>
  );
}

function BusinessCard({ orgName, contactPhone, clientUrl, pending, onSave }: {
  orgName: string; contactPhone: string | null; clientUrl: string; pending: boolean;
  onSave: (v: { name: string; phone: string }) => void;
}) {
  const [name, setName] = useState(orgName);
  const [phone, setPhone] = useState(contactPhone ?? "");
  const dirty = name.trim() !== orgName || phone !== (contactPhone ?? "");
  return (
    <section aria-labelledby="negocio-title" className="flex flex-col gap-4 rounded-2xl bg-surface p-5 text-text-main">
      <h2 id="negocio-title" className="font-display text-headline-md uppercase">Negocio</h2>
      <form className="flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); if (dirty && !pending) onSave({ name, phone }); }}>
        <div className="flex flex-col gap-2">
          <Label htmlFor="org-name" className="text-label-lg">Nombre</Label>
          <Input id="org-name" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} className={inputClass} />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="org-phone" className="text-label-lg">WhatsApp del dueño</Label>
          <Input id="org-phone" type="tel" inputMode="tel" value={phone} placeholder="0981 000 000" onChange={(e) => setPhone(e.target.value)} className={inputClass} />
          <p className="text-label-sm text-text-muted">Lo usamos solo para ayudarte con tu cuenta y tu plan.</p>
        </div>
        <Button type="submit" size="touch" className="self-start" disabled={pending || !dirty || name.trim().length < 2}>Guardar</Button>
      </form>
      <div className="flex flex-col gap-1 rounded-xl bg-surface-tint px-4 py-3">
        <span className="text-label-lg">Página para tus clientes</span>
        <span className="flex flex-wrap items-center gap-1">
          <code className="min-w-0 flex-1 truncate text-label-sm">{clientUrl}</code>
          <Button type="button" variant="ghost" size="touch" onClick={() => copy(clientUrl, "Enlace copiado")}><Copy /> Copiar</Button>
        </span>
      </div>
    </section>
  );
}

function WorkCard({ settings, features, pending, onSave }: {
  settings: Settings; features: { commissions: boolean; barberCharge: boolean }; pending: boolean; onSave: (v: Settings) => void;
}) {
  const [s, setS] = useState(settings);
  const dirty = JSON.stringify(s) !== JSON.stringify(settings);
  return (
    <section aria-labelledby="trabajo-title" className="flex flex-col gap-3 rounded-2xl bg-surface p-5 text-text-main">
      <h2 id="trabajo-title" className="font-display text-headline-md uppercase">Cómo trabajan</h2>
      <Toggle label="Usar comisiones (porcentaje)" help="Muestra el % en barberos, servicios y productos, y lo calcula en cada cobro."
        locked={!features.commissions} checked={s.commissionMode === "percentage"} onChange={(v) => setS({ ...s, commissionMode: v ? "percentage" : "none" })} />
      <Toggle label="El barbero puede cobrar desde su celular" help="Si está apagado, cobra solo el mostrador."
        locked={!features.barberCharge} checked={s.barberCanCharge} onChange={(v) => setS({ ...s, barberCanCharge: v })} />
      <div className="flex items-center justify-between gap-4 rounded-xl bg-surface-tint px-4 py-3">
        <Label htmlFor="max-tickets" className="flex flex-col items-start gap-0">
          <span className="text-body-md">Turnos activos por celular</span>
          <span className="text-label-sm font-normal text-text-muted">Cuántos números puede sacar un mismo celular por QR.</span>
        </Label>
        <Input id="max-tickets" type="number" min={1} max={10} value={s.maxActiveTicketsPerPhone}
          onChange={(e) => setS({ ...s, maxActiveTicketsPerPhone: Math.min(10, Math.max(1, Number(e.target.value) || 1)) })} className={`${inputClass} w-20`} />
      </div>
      <Button size="touch" className="self-start" disabled={pending || !dirty} onClick={() => onSave(s)}>Guardar ajustes</Button>
    </section>
  );
}

function BranchDialog({ branch, pending, onClose, onSave }: {
  branch: BranchRow | null;
  pending: boolean;
  onClose: () => void;
  onSave: (v: { id?: string; name: string; address: string; active: boolean; qrCheckinEnabled: boolean }) => void;
}) {
  const initial = { name: branch?.name ?? "", address: branch?.address ?? "", active: branch?.active ?? true, qrCheckinEnabled: branch?.qrCheckinEnabled ?? true };
  const [v, setV] = useState(initial);
  const dirty = JSON.stringify(v) !== JSON.stringify(initial);
  return (
    <FormDialog open onOpenChange={(o) => !o && onClose()} title={branch ? `Editar ${branch.name}` : "Nueva sucursal"}
      description={branch ? undefined : "Cada sucursal tiene su fila, su caja, su cartel QR y su pantalla TV."}
      submitLabel={branch ? "Guardar cambios" : "Crear sucursal"} pending={pending} dirty={dirty}
      canSubmit={v.name.trim().length >= 2 && (branch === null || dirty)} onSubmit={() => onSave({ id: branch?.id, ...v })}>
      <div className="flex flex-col gap-2">
        <Label htmlFor="branch-name" className="text-label-lg">Nombre</Label>
        <Input id="branch-name" autoFocus={!branch} value={v.name} maxLength={80} placeholder="Casa Central" onChange={(e) => setV({ ...v, name: e.target.value })} className={inputClass} />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="branch-address" className="text-label-lg">Dirección (opcional)</Label>
        <Input id="branch-address" value={v.address} maxLength={160} placeholder="Av. España 1234" onChange={(e) => setV({ ...v, address: e.target.value })} className={inputClass} />
      </div>
      <Toggle label="Número por QR" help="Los clientes sacan número escaneando el cartel con su celular." checked={v.qrCheckinEnabled} onChange={(x) => setV({ ...v, qrCheckinEnabled: x })} />
      {branch ? <Toggle label="Sucursal activa" help="Una sucursal inactiva no aparece para elegir." checked={v.active} onChange={(x) => setV({ ...v, active: x })} /> : null}
    </FormDialog>
  );
}
