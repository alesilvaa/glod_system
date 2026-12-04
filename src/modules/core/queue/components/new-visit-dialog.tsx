"use client";

import { useState } from "react";
import { Printer, Ticket as TicketIcon, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatDayMonth, formatTime, formatWait } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { CustomerMatches, PickedCustomer } from "@/modules/core/customers/components/customer-picker";
import type { CustomerMatch } from "@/modules/core/customers/schema";
import { useQueueAction } from "../client";
import type { QueueState, ServiceOption } from "../types";
import { StaffStatusBadge } from "./bits";

type Created = { ticketNo: number; name: string; waitMin: number; createdAt: Date };

export function NewVisitDialog({ open, onOpenChange, orgId, branch, orgName, services, state, estimateFor }: {
  open: boolean;
  orgId: string;
  onOpenChange: (open: boolean) => void;
  branch: { id: string; name: string };
  orgName: string;
  services: ServiceOption[];
  state: QueueState;
  /** Espera estimada (min) si entrara ahora con ese barbero (null = cualquiera). */
  estimateFor: (staffId: string | null, serviceId: string | null) => number;
}) {
  const action = useQueueAction(branch.id);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [customer, setCustomer] = useState<CustomerMatch | null>(null);
  const [staffId, setStaffId] = useState<string | null>(null);
  const [serviceId, setServiceId] = useState<string | null>(services[0]?.id ?? null);
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<Created | null>(null);

  const waiting = state.visits.filter((v) => v.status === "waiting");
  const working = state.staff.filter((s) => s.status !== "off");

  function reset() {
    setName(""); setPhone(""); setCustomer(null); setStaffId(null); setServiceId(services[0]?.id ?? null); setError(null); setCreated(null);
  }

  function close(next: boolean) {
    onOpenChange(next);
    if (!next) reset();
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!customer && !name.trim()) return setError("Ingresá el nombre del cliente.");
    setError(null);
    const waitMin = estimateFor(staffId, serviceId);
    action.mutate(
      { fn: "create_visit", args: customer
        // Cliente elegido: la base usa su nombre y su celular.
        ? { _branch: branch.id, _customer_name: "", _customer: customer.id, _requested_staff: staffId ?? undefined, _service: serviceId ?? undefined }
        : { _branch: branch.id, _customer_name: name.trim(), _customer_phone: phone.trim() || undefined,
            _requested_staff: staffId ?? undefined, _service: serviceId ?? undefined } },
      { onSuccess: (v) => v && setCreated({ ticketNo: v.ticket_no, name: v.customer_name, waitMin, createdAt: new Date() }) },
    );
  }

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="max-h-[92dvh] gap-0 overflow-y-auto rounded-2xl p-0 text-text-main sm:max-w-3xl">
        <header className="flex items-center gap-4 bg-app-bg-elevated px-6 py-5 text-on-app-bg">
          <div>
            <DialogTitle className="font-display text-headline-lg uppercase">
              {created ? `Turno #${created.ticketNo}` : "Asignar un número"}
            </DialogTitle>
            <DialogDescription className="text-label-lg text-on-blue-muted">
              {branch.name} · {waiting.length} en espera
            </DialogDescription>
          </div>
        </header>

        {created ? (
          <div className="flex flex-col items-center gap-4 p-8 text-center">
            <p className="text-body-lg">Número para <strong>{created.name}</strong></p>
            <p className="num text-[120px] leading-none font-bold text-primary" aria-label={`Número ${created.ticketNo}`}>#{created.ticketNo}</p>
            <p className="text-body-md text-text-muted">Espera estimada: {formatWait(created.waitMin)}</p>
            <div className="mt-2 flex w-full flex-wrap justify-center gap-3">
              <Button size="touch-lg" variant="secondary" onClick={() => window.print()}>
                <Printer strokeWidth={1.75} /> Imprimir ticket
              </Button>
              <Button size="touch-lg" onClick={() => close(false)}>Listo</Button>
            </div>
            {/* Ticket 80 mm: solo visible al imprimir */}
            <div className="print-ticket invisible fixed -left-[9999px] text-center font-sans">
              <p style={{ fontSize: 14, fontWeight: 600 }}>{orgName}</p>
              <p style={{ fontSize: 12 }}>{branch.name}</p>
              <p style={{ fontSize: 72, fontWeight: 700, lineHeight: 1.1 }}>#{created.ticketNo}</p>
              <p style={{ fontSize: 14 }}>{created.name}</p>
              <p style={{ fontSize: 12 }}>Espera estimada: {formatWait(created.waitMin)}</p>
              <p style={{ fontSize: 11 }}>{formatDayMonth(created.createdAt)} · {formatTime(created.createdAt)}</p>
            </div>
          </div>
        ) : (
          <form onSubmit={submit} className="flex flex-col gap-6 p-6" noValidate>
            {customer ? (
              <PickedCustomer customer={customer} onClear={() => setCustomer(null)}>
                {(() => {
                  // Si suele atenderlo alguien que está trabajando, se lo puede pedir de un toque.
                  const usual = working.find((s) => s.display_name === customer.usual_staff);
                  return usual && staffId !== usual.id ? (
                    <Button type="button" variant="secondary" size="touch" className="self-start" onClick={() => setStaffId(usual.id)}>
                      Pedir a {usual.display_name}
                    </Button>
                  ) : null;
                })()}
              </PickedCustomer>
            ) : (
              <>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="flex flex-col gap-2">
                    <Label htmlFor="visit-name" className="text-label-lg">Nombre del cliente</Label>
                    <Input id="visit-name" autoFocus autoComplete="off" maxLength={40} value={name}
                      onChange={(e) => setName(e.target.value)} className="h-12 rounded-xl bg-surface-tint px-4 text-body-md" />
                  </div>
                  <div className="flex flex-col gap-2">
                    <Label htmlFor="visit-phone" className="text-label-lg">Celular (opcional)</Label>
                    <Input id="visit-phone" type="tel" inputMode="tel" autoComplete="off" placeholder="0981 000 000" value={phone}
                      onChange={(e) => setPhone(e.target.value)} className="h-12 rounded-xl bg-surface-tint px-4 text-body-md" />
                    <p className="text-label-sm text-text-muted">Con celular queda guardado como cliente.</p>
                  </div>
                </div>
                <CustomerMatches orgId={orgId} name={name} phone={phone} onPick={(c) => { setCustomer(c); setError(null); }} />
              </>
            )}

            <fieldset className="flex flex-col gap-2">
              <legend className="mb-2 text-label-lg">Preferencia de barbero</legend>
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                <Choice selected={staffId === null} onClick={() => setStaffId(null)} label="Más rápido">
                  <span className="flex items-center justify-between text-primary">
                    <Zap className="size-4" /> <span className="text-label-sm">~{estimateFor(null, serviceId)} min</span>
                  </span>
                  <span className="text-body-lg">Más rápido</span>
                  <span className="text-label-sm text-text-muted">Primer disponible</span>
                </Choice>
                {working.map((s) => {
                  const mine = waiting.filter((v) => v.requested_staff_id === s.id).length;
                  return (
                    <Choice key={s.id} selected={staffId === s.id} onClick={() => setStaffId(s.id)} label={s.display_name}>
                      <StaffStatusBadge status={s.status} />
                      <span className="text-body-lg">{s.display_name}</span>
                      <span className="text-label-sm text-text-muted">
                        {mine === 0 ? "Nadie lo pidió" : `${mine} lo ${mine === 1 ? "pidió" : "pidieron"}`}
                      </span>
                    </Choice>
                  );
                })}
              </div>
            </fieldset>

            {services.length > 0 ? (
              <fieldset className="flex flex-col gap-2">
                <legend className="mb-2 text-label-lg">Servicio estimado</legend>
                <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
                  {services.slice(0, 6).map((s) => (
                    <Choice key={s.id} selected={serviceId === s.id} onClick={() => setServiceId(s.id)} label={s.name}>
                      <span className="flex items-baseline justify-between gap-2">
                        <span className="text-body-md">{s.name}</span>
                        <span className="num text-headline-md">{Math.round(s.priceGs / 1000)}k</span>
                      </span>
                      <span className="text-label-sm text-text-muted">{s.durationMin} min</span>
                    </Choice>
                  ))}
                </div>
              </fieldset>
            ) : null}

            {error ? <p role="alert" className="rounded-xl bg-danger-bg px-4 py-3 text-label-lg text-on-danger-bg">{error}</p> : null}

            <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-border-subtle pt-5">
              <p className="text-label-sm text-text-muted">Aparece al instante en la fila del mostrador y de los barberos.</p>
              <div className="flex gap-3">
                <Button type="button" variant="secondary" size="touch-lg" onClick={() => close(false)}>Cancelar</Button>
                <Button type="submit" size="touch-lg" disabled={action.isPending}>
                  <TicketIcon strokeWidth={1.75} /> Dar número
                </Button>
              </div>
            </footer>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}

function Choice({ selected, onClick, label, disabled, children }: {
  selected: boolean;
  onClick: () => void;
  label: string;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button type="button" aria-pressed={selected} aria-label={label} onClick={onClick} disabled={disabled}
      className={cn(
        "flex min-h-24 flex-col items-start justify-between gap-1 rounded-xl border p-3 text-left transition-colors duration-100 disabled:opacity-50",
        selected ? "border-2 border-primary bg-surface-tint" : "border-border-subtle bg-surface hover:bg-surface-tint",
      )}>
      {children}
    </button>
  );
}
