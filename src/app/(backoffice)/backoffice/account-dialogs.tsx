"use client";

import { useState, type ReactNode } from "react";
import { TriangleAlert } from "lucide-react";
import { MoneyInput } from "@/components/money-input";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatGs } from "@/lib/money";
import { useBo, usePreview } from "./client";
import { lastDay, METHOD, type Plan } from "./schema";

export const field = "h-12 w-full rounded-xl border border-input bg-surface-tint px-3 text-body-md";
type OrgRef = { id: string; name: string; plan_code: string | null; requested_plan_code: string | null };
type Preview = ReturnType<typeof usePreview>;
type DialogProps = { org: OrgRef; open: boolean; onClose: () => void };

function Shell({ open, onClose, title, description, children }: {
  open: boolean; onClose: () => void; title: string; description: string; children: ReactNode;
}) {
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto rounded-2xl text-text-main sm:max-w-md">
        <DialogTitle className="font-display text-headline-md uppercase">{title}</DialogTitle>
        <DialogDescription>{description}</DialogDescription>
        {children}
      </DialogContent>
    </Dialog>
  );
}

/** Antes → después, con aviso si queda por encima de los límites del plan. */
function PreviewBox({ preview, converts }: { preview: Preview; converts?: boolean }) {
  if (preview.isError) {
    return <p role="alert" className="rounded-xl bg-danger-bg px-4 py-3 text-body-md text-on-danger-bg">{preview.error.message}</p>;
  }
  const p = preview.data;
  if (!p) return <p className="rounded-xl bg-surface-tint px-4 py-3 text-body-md text-text-muted">Calculando…</p>;
  const over = [
    p.max_staff !== null && p.staff > p.max_staff ? `${p.staff} barberos (permite ${p.max_staff})` : null,
    p.max_branches !== null && p.branches > p.max_branches ? `${p.branches} sucursales (permite ${p.max_branches})` : null,
  ].filter(Boolean);
  return (
    <div role="status" aria-label="Cómo queda" className="flex flex-col gap-2 rounded-xl bg-info-bg px-4 py-3 text-on-info-bg">
      <p className="text-label-lg">Ahora: {lastDay(p.current_ends_at)}</p>
      <p className="text-body-lg">Queda hasta: <strong>{lastDay(p.ends_at)}</strong></p>
      {converts && p.remaining_days > 0 ? (
        <p className="text-label-lg">Le quedan {p.remaining_days} días: equivalen a {p.converted_days} en el plan nuevo.</p>
      ) : null}
      {over.length ? (
        <p className="flex gap-2 text-label-lg"><TriangleAlert className="size-4 shrink-0" /> Tiene {over.join(" y ")}. Los va a seguir usando, pero no podrá agregar más.</p>
      ) : null}
    </div>
  );
}

const ready = (p: Preview) => p.isSuccess && !p.isFetching;

export function PaymentDialog({ org, plans, open, onClose }: DialogProps & { plans: Plan[] }) {
  const bo = useBo();
  const [plan, setPlan] = useState(org.requested_plan_code ?? org.plan_code ?? plans[0]?.code ?? "");
  const [months, setMonths] = useState(1);
  const price = (p: string, m: number) => (plans.find((x) => x.code === p)?.priceGs ?? 0) * m;
  const [amount, setAmount] = useState<number | null>(price(plan, 1));
  const [method, setMethod] = useState<keyof typeof METHOD>("transfer");
  const [reference, setReference] = useState("");
  const [note, setNote] = useState("");
  const preview = usePreview(org.id, open ? { _plan: plan, _months: months } : null);

  return (
    <Shell open={open} onClose={onClose} title="Registrar pago" description={`${org.name}. Activa el plan y conserva los días pagados que le queden.`}>
      <div className="grid grid-cols-2 gap-3">
        <div className="flex flex-col gap-1">
          <Label htmlFor="pay-plan">Plan</Label>
          <select id="pay-plan" className={field} value={plan} onChange={(e) => { setPlan(e.target.value); setAmount(price(e.target.value, months)); }}>
            {plans.map((p) => <option key={p.code} value={p.code}>{p.name}</option>)}
          </select>
        </div>
        <div className="flex flex-col gap-1">
          <Label htmlFor="pay-months">Meses</Label>
          <select id="pay-months" className={field} value={months} onChange={(e) => { setMonths(Number(e.target.value)); setAmount(price(plan, Number(e.target.value))); }}>
            {[1, 2, 3, 6, 12].map((m) => <option key={m} value={m}>{m}</option>)}
          </select>
        </div>
        <div className="col-span-2 flex flex-col gap-1">
          <Label htmlFor="pay-amount">Monto cobrado</Label>
          <MoneyInput id="pay-amount" value={amount} onChange={setAmount} />
        </div>
        <div className="flex flex-col gap-1">
          <Label htmlFor="pay-method">Medio</Label>
          <select id="pay-method" className={field} value={method} onChange={(e) => setMethod(e.target.value as keyof typeof METHOD)}>
            {Object.entries(METHOD).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </div>
        <div className="flex flex-col gap-1">
          <Label htmlFor="pay-ref">Referencia</Label>
          <Input id="pay-ref" className={field} value={reference} maxLength={120} placeholder="Nº de comprobante" onChange={(e) => setReference(e.target.value)} />
        </div>
        <div className="col-span-2 flex flex-col gap-1">
          <Label htmlFor="pay-note">Nota interna (opcional)</Label>
          <Input id="pay-note" className={field} value={note} maxLength={300} placeholder="Ej. Descuento por pago anual" onChange={(e) => setNote(e.target.value)} />
        </div>
      </div>
      <PreviewBox preview={preview} converts={org.plan_code !== null && org.plan_code !== plan} />
      <Button size="touch-lg" disabled={bo.isPending || amount === null || !ready(preview)}
        onClick={() => amount !== null && bo.mutate({ fn: "bo_register_payment", done: "Pago registrado y plan activado", args: {
          _org: org.id, _plan: plan, _months: months, _amount_gs: amount, _method: method,
          _reference: reference || undefined, _note: note || undefined, _expected_end: preview.data?.ends_at ?? undefined,
        } }, { onSuccess: onClose })}>
        Registrar {amount !== null ? formatGs(amount) : ""}
      </Button>
    </Shell>
  );
}

export function PlanDialog({ org, plans, open, onClose }: DialogProps & { plans: Plan[] }) {
  const bo = useBo();
  const options = plans.filter((p) => p.code !== org.plan_code);
  const [plan, setPlan] = useState(options[0]?.code ?? "");
  const [reason, setReason] = useState("");
  const preview = usePreview(org.id, open && plan ? { _plan: plan, _months: 0 } : null);
  return (
    <Shell open={open} onClose={onClose} title="Cambiar plan" description={`${org.name}. Sin cobro: sus días se convierten según el precio de cada plan.`}>
      <div className="flex flex-col gap-1">
        <Label htmlFor="change-plan">Plan nuevo</Label>
        <select id="change-plan" className={field} value={plan} onChange={(e) => setPlan(e.target.value)}>
          {options.map((p) => <option key={p.code} value={p.code}>{p.name} · {formatGs(p.priceGs)}</option>)}
        </select>
      </div>
      <div className="flex flex-col gap-1">
        <Label htmlFor="change-reason">Motivo</Label>
        <Input id="change-reason" className={field} maxLength={200} value={reason} placeholder="Ej. Suma dos barberos" onChange={(e) => setReason(e.target.value)} />
      </div>
      <PreviewBox preview={preview} converts />
      <Button size="touch-lg" disabled={bo.isPending || reason.trim().length < 3 || !ready(preview)}
        onClick={() => bo.mutate({ fn: "bo_change_plan", done: "Plan cambiado", args: {
          _org: org.id, _plan: plan, _reason: reason, _expected_end: preview.data?.ends_at ?? undefined,
        } }, { onSuccess: onClose })}>
        Cambiar plan
      </Button>
    </Shell>
  );
}

export function DaysDialog({ org, open, onClose, canRemove }: DialogProps & { canRemove: boolean }) {
  const bo = useBo();
  const [remove, setRemove] = useState(false);
  const [count, setCount] = useState("7");
  const [reason, setReason] = useState("");
  const n = Number(count);
  const valid = Number.isInteger(n) && n >= 1 && n <= 365;
  const days = remove ? -n : n;
  const preview = usePreview(org.id, open && valid ? { _days: days } : null);
  return (
    <Shell open={open} onClose={onClose} title="Dar o quitar días"
      description={`${org.name}. Sin cobro.${canRemove ? " Si ya venció, los días cuentan desde hoy." : " Darle días también lo reactiva."}`}>
      <div className="grid grid-cols-2 gap-3">
        <div className="flex flex-col gap-1">
          <Label htmlFor="days-kind">Acción</Label>
          <select id="days-kind" className={field} value={remove ? "remove" : "add"} onChange={(e) => setRemove(e.target.value === "remove")}>
            <option value="add">Dar días</option>
            {canRemove ? <option value="remove">Quitar días</option> : null}
          </select>
        </div>
        <div className="flex flex-col gap-1">
          <Label htmlFor="days-count">Cantidad</Label>
          <Input id="days-count" type="number" inputMode="numeric" min={1} max={365} className={field} value={count} onChange={(e) => setCount(e.target.value)} />
        </div>
      </div>
      <div className="flex flex-col gap-1">
        <Label htmlFor="days-reason">Motivo</Label>
        <Input id="days-reason" className={field} maxLength={200} value={reason} placeholder="Ej. Estuvo sin internet" onChange={(e) => setReason(e.target.value)} />
      </div>
      {valid ? <PreviewBox preview={preview} /> : <p role="alert" className="text-body-md text-danger">Poné entre 1 y 365 días.</p>}
      <Button size="touch-lg" disabled={bo.isPending || !valid || reason.trim().length < 3 || !ready(preview)}
        onClick={() => bo.mutate({ fn: "bo_adjust_days", done: "Vencimiento actualizado", args: {
          _org: org.id, _days: days, _reason: reason, _expected_end: preview.data?.ends_at ?? undefined,
        } }, { onSuccess: onClose })}>
        {remove ? "Quitar" : "Dar"} {valid ? `${n} ${n === 1 ? "día" : "días"}` : "días"}
      </Button>
    </Shell>
  );
}
