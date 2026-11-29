"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { changeMyPassword, leaveOrg, setInitialPassword, updateMyName } from "../account-actions";
import { ROLE_LABELS, type MemberRole } from "../roles";
import { PasswordField } from "./form-bits";

type Org = { orgId: string; orgName: string; role: MemberRole; branches: { name: string }[] };
const inputClass = "h-12 rounded-xl bg-surface-tint px-4 text-body-md";

export function AccountView({ name, email, hasPassword = true, orgs }: {
  name: string | null;
  email: string | null;
  hasPassword?: boolean;
  orgs: Org[];
}) {
  const [pending, start] = useTransition();
  const [fullName, setFullName] = useState(name ?? "");
  const [pw, setPw] = useState({ current: "", next: "", confirm: "" });
  const [leaving, setLeaving] = useState<Org | null>(null);
  const run = (fn: () => Promise<{ ok: boolean; error?: string; message?: string } | void>, after?: () => void) =>
    start(async () => {
      const r = await fn();
      if (!r) return;
      if (r.ok) { toast.success(r.message ?? "Listo"); after?.(); } else toast.error(r.error ?? "No se pudo.");
    });

  return (
    <div className="flex flex-col gap-6">
      <section aria-labelledby="datos-title" className="flex flex-col gap-4 rounded-2xl bg-surface p-5 text-text-main">
        <h2 id="datos-title" className="font-display text-headline-md uppercase">Tus datos</h2>
        <div className="grid gap-4 sm:grid-cols-[1fr_auto] sm:items-end">
          <div className="flex flex-col gap-2">
            <Label htmlFor="my-name" className="text-label-lg">Nombre</Label>
            <Input id="my-name" value={fullName} maxLength={60} onChange={(e) => setFullName(e.target.value)} className={inputClass} />
          </div>
          <Button size="touch" disabled={pending || fullName.trim() === (name ?? "")} onClick={() => run(() => updateMyName(fullName))}>Guardar</Button>
        </div>
        <p className="text-label-lg"><span className="text-text-muted">Correo:</span> {email}</p>
      </section>

      <section aria-labelledby="clave-title" className="flex flex-col gap-4 rounded-2xl bg-surface p-5 text-text-main">
        <h2 id="clave-title" className="font-display text-headline-md uppercase">
          {hasPassword ? "Cambiar contraseña" : "Crear contraseña"}
        </h2>
        {hasPassword ? (
          <form className="grid gap-4 sm:grid-cols-3" onSubmit={(e) => {
            e.preventDefault();
            run(() => changeMyPassword(pw), () => setPw({ current: "", next: "", confirm: "" }));
          }}>
            <PasswordField id="pw-current" name="current" label="Contraseña actual" autoComplete="current-password"
              value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} required />
            <PasswordField id="pw-next" name="next" label="Nueva (mínimo 8)" autoComplete="new-password"
              value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} required />
            <PasswordField id="pw-confirm" name="confirm" label="Repetí la nueva" autoComplete="new-password"
              value={pw.confirm} onChange={(e) => setPw({ ...pw, confirm: e.target.value })} required />
            <Button type="submit" size="touch" className="sm:col-span-3 sm:justify-self-start" disabled={pending || !pw.current || pw.next.length < 8}>
              Cambiar contraseña
            </Button>
          </form>
        ) : (
          <form className="grid gap-4 sm:grid-cols-2" onSubmit={(e) => {
            e.preventDefault();
            run(() => setInitialPassword({ next: pw.next, confirm: pw.confirm }), () => setPw({ current: "", next: "", confirm: "" }));
          }}>
            <PasswordField id="pw-next" name="next" label="Nueva (mínimo 8)" autoComplete="new-password"
              value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} required />
            <PasswordField id="pw-confirm" name="confirm" label="Repetí la nueva" autoComplete="new-password"
              value={pw.confirm} onChange={(e) => setPw({ ...pw, confirm: e.target.value })} required />
            <Button type="submit" size="touch" className="sm:col-span-2 sm:justify-self-start" disabled={pending || pw.next.length < 8}>
              Crear contraseña
            </Button>
          </form>
        )}
      </section>

      <section aria-labelledby="negocios-title" className="flex flex-col gap-3 rounded-2xl bg-surface p-5 text-text-main">
        <h2 id="negocios-title" className="font-display text-headline-md uppercase">Mis negocios</h2>
        {orgs.length === 0 ? (
          <p className="text-body-md text-text-muted">Todavía no sos parte de ningún negocio. <Link href="/empezar/negocio" className="text-primary underline">Crear el mío</Link></p>
        ) : (
          <ul className="divide-y divide-border-subtle">
            {orgs.map((o) => (
              <li key={o.orgId} className="flex flex-wrap items-center gap-3 py-3">
                <div className="flex min-w-0 flex-1 flex-col">
                  <span className="text-body-lg">{o.orgName}</span>
                  <span className="text-label-sm text-text-muted">{ROLE_LABELS[o.role]} · {o.branches.map((b) => b.name).join(", ")}</span>
                </div>
                {o.role !== "owner" ? (
                  <Button variant="ghost" size="touch" disabled={pending} onClick={() => setLeaving(o)}>Salir de este negocio</Button>
                ) : null}
              </li>
            ))}
          </ul>
        )}
        <Link href="/elegir-sucursal" className="self-start text-label-lg text-primary">Cambiar de sucursal o negocio →</Link>
      </section>

      <Dialog open={leaving !== null} onOpenChange={(o) => !o && setLeaving(null)}>
        <DialogContent className="rounded-2xl text-text-main sm:max-w-md">
          <DialogTitle className="font-display text-headline-md uppercase">¿Salir de {leaving?.orgName}?</DialogTitle>
          <DialogDescription>Vas a dejar de ver ese negocio. Para volver, el dueño te tiene que invitar de nuevo.</DialogDescription>
          <div className="flex gap-2">
            <Button variant="destructive" size="touch" onClick={() => { const o = leaving; setLeaving(null); if (o) run(() => leaveOrg(o.orgId)); }}>Sí, salir</Button>
            <Button variant="ghost" size="touch" onClick={() => setLeaving(null)}>Cancelar</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
