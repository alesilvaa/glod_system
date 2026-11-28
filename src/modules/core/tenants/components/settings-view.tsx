"use client";

import { useState, useTransition } from "react";
import { Copy, Plus, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { LockBadge } from "@/components/states/locked";
import { Switch } from "@/components/ui/switch";
import { regenerateTvLink, saveBranch, saveBusiness, saveSettings } from "../settings-actions";

export type BranchRow = { id: string; name: string; address: string | null; active: boolean; qrCheckinEnabled: boolean; displayToken: string };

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

export function SettingsView({ orgName, contactPhone, slug, siteUrl, settings, branches, maxBranches, features }: {
  orgName: string;
  contactPhone: string | null;
  features: { commissions: boolean; barberCharge: boolean };
  slug: string;
  siteUrl: string;
  settings: { commissionMode: "none" | "percentage"; barberCanCharge: boolean; maxActiveTicketsPerPhone: number };
  branches: BranchRow[];
  maxBranches: number;
}) {
  const [pending, start] = useTransition();
  const [name, setName] = useState(orgName);
  const [phone, setPhone] = useState(contactPhone ?? "");
  const [s, setS] = useState(settings);
  const [editing, setEditing] = useState<BranchRow | "new" | null>(null);
  const run = (fn: () => Promise<{ ok: boolean; error?: string; message?: string }>, after?: () => void) =>
    start(async () => {
      const r = await fn();
      if (r.ok) { toast.success(r.message ?? "Guardado"); after?.(); } else toast.error(r.error ?? "No pudimos guardar.");
    });
  const activeCount = branches.filter((b) => b.active).length;

  return (
    <main className="mx-auto flex w-full max-w-[1000px] flex-1 flex-col gap-6 p-4 pb-24 lg:p-8">
      <header>
        <h1 className="font-display text-headline-lg uppercase">Configuración</h1>
        <p className="text-body-md text-on-blue-muted">Tu negocio, sucursales y cómo trabajan.</p>
      </header>

      <section aria-labelledby="negocio-title" className="flex flex-col gap-4 rounded-2xl bg-surface p-5 text-text-main">
        <h2 id="negocio-title" className="font-display text-headline-md uppercase">Negocio</h2>
        <div className="grid gap-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
          <div className="flex flex-col gap-2">
            <Label htmlFor="org-name" className="text-label-lg">Nombre</Label>
            <Input id="org-name" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} className={inputClass} />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="org-phone" className="text-label-lg">WhatsApp del dueño</Label>
            <Input id="org-phone" type="tel" inputMode="tel" value={phone} placeholder="0981 000 000" onChange={(e) => setPhone(e.target.value)} className={inputClass} />
          </div>
          <Button size="touch" disabled={pending || (name.trim() === orgName && phone === (contactPhone ?? ""))}
            onClick={() => run(() => saveBusiness({ name, phone }))}>Guardar</Button>
        </div>
        <p className="text-label-sm text-text-muted">Lo usamos solo para ayudarte con tu cuenta y tu plan.</p>
        <p className="text-label-sm text-text-muted">Dirección para tus clientes: {siteUrl}/b/{slug}</p>
      </section>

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
            onChange={(e) => setS({ ...s, maxActiveTicketsPerPhone: Number(e.target.value) || 1 })} className={`${inputClass} w-20`} />
        </div>
        <Button size="touch" className="self-start" disabled={pending} onClick={() => run(() => saveSettings(s))}>Guardar ajustes</Button>
      </section>

      <section aria-labelledby="sucursales-title" className="flex flex-col gap-3 rounded-2xl bg-surface p-5 text-text-main">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="sucursales-title" className="font-display text-headline-md uppercase">Sucursales</h2>
          <span className="text-label-lg text-text-muted">{activeCount} de {Number.isFinite(maxBranches) ? maxBranches : "∞"} en tu plan</span>
        </div>
        <ul className="divide-y divide-border-subtle">
          {branches.map((b) => {
            const tv = `${siteUrl}/tv/${b.displayToken}`;
            return (
              <li key={b.id} className="flex flex-col gap-2 py-3">
                <div className="flex flex-wrap items-center gap-3">
                  <div className="flex min-w-0 flex-1 flex-col">
                    <span className="text-body-lg">{b.name}{b.active ? "" : " (inactiva)"}</span>
                    <span className="text-label-sm text-text-muted">{b.address ?? "Sin dirección"} · QR {b.qrCheckinEnabled ? "activado" : "apagado"}</span>
                  </div>
                  <a href={`/panel/qr?sucursal=${b.id}`} className="flex h-12 items-center rounded-xl px-4 text-label-lg text-primary hover:bg-surface-tint">Cartel QR</a>
                  <a href={`/tv/${b.displayToken}`} target="_blank" rel="noopener noreferrer" className="flex h-12 items-center rounded-xl px-4 text-label-lg text-primary hover:bg-surface-tint">Abrir TV</a>
                  <Button variant="secondary" size="touch" onClick={() => setEditing(b)}>Editar</Button>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-label-sm">
                  <span className="text-text-muted">Pantalla TV:</span>
                  <code className="max-w-full truncate rounded bg-neutral-bg px-2 py-1">{tv}</code>
                  <Button variant="ghost" size="touch" aria-label={`Copiar enlace de TV de ${b.name}`}
                    onClick={() => navigator.clipboard.writeText(tv).then(() => toast.success("Enlace copiado"))}><Copy /> Copiar</Button>
                  <Button variant="ghost" size="touch" aria-label={`Renovar enlace de TV de ${b.name}`} disabled={pending}
                    onClick={() => confirm("El enlace actual de la TV va a dejar de funcionar. ¿Seguimos?") && run(() => regenerateTvLink(b.id))}>
                    <RefreshCw /> Renovar
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
        {editing ? (
          <BranchEditor key={editing === "new" ? "new" : editing.id} branch={editing === "new" ? null : editing} pending={pending}
            onCancel={() => setEditing(null)} onSave={(v) => run(() => saveBranch(v), () => setEditing(null))} />
        ) : (
          <Button variant="secondary" size="touch" className="self-start" disabled={activeCount >= maxBranches}
            onClick={() => setEditing("new")}>
            <Plus /> {activeCount >= maxBranches ? "Tu plan no permite más sucursales" : "Agregar sucursal"}
          </Button>
        )}
      </section>
    </main>
  );
}

function BranchEditor({ branch, pending, onCancel, onSave }: {
  branch: BranchRow | null;
  pending: boolean;
  onCancel: () => void;
  onSave: (v: { id?: string; name: string; address: string; active: boolean; qrCheckinEnabled: boolean }) => void;
}) {
  const [v, setV] = useState({ name: branch?.name ?? "", address: branch?.address ?? "", active: branch?.active ?? true, qrCheckinEnabled: branch?.qrCheckinEnabled ?? true });
  return (
    <form className="flex flex-col gap-3 rounded-xl border border-border-subtle p-4" onSubmit={(e) => { e.preventDefault(); onSave({ id: branch?.id, ...v }); }}>
      <h3 className="text-headline-sm">{branch ? `Editar ${branch.name}` : "Nueva sucursal"}</h3>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="flex flex-col gap-2">
          <Label htmlFor="branch-name" className="text-label-lg">Nombre</Label>
          <Input id="branch-name" value={v.name} maxLength={80} onChange={(e) => setV({ ...v, name: e.target.value })} className={inputClass} />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="branch-address" className="text-label-lg">Dirección</Label>
          <Input id="branch-address" value={v.address} maxLength={160} onChange={(e) => setV({ ...v, address: e.target.value })} className={inputClass} />
        </div>
      </div>
      <Toggle label="Check-in por QR" help="Los clientes sacan número desde su celular." checked={v.qrCheckinEnabled} onChange={(x) => setV({ ...v, qrCheckinEnabled: x })} />
      {branch ? <Toggle label="Sucursal activa" help="Una sucursal inactiva no aparece para elegir." checked={v.active} onChange={(x) => setV({ ...v, active: x })} /> : null}
      <div className="flex gap-2">
        <Button type="submit" size="touch" disabled={pending || v.name.trim().length < 2}>Guardar</Button>
        <Button type="button" variant="ghost" size="touch" onClick={onCancel}>Cancelar</Button>
      </div>
    </form>
  );
}
