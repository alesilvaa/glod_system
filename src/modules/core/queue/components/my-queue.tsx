"use client";

import { useEffect, useRef, useState } from "react";
import { Coffee, Megaphone, Plus, Receipt, Send } from "lucide-react";
import { toast } from "sonner";
import { FormDialog } from "@/components/patterns/form-dialog";
import { EmptyState, ErrorState, LoadingState } from "@/components/states/states";
import { Button } from "@/components/ui/button";
import { formatGs } from "@/lib/money";
import { cn } from "@/lib/utils";
import { useMyDay } from "@/modules/core/reports/my-day";
import { pct } from "@/modules/core/reports/types";
import { chargedToast, isCashClosed, useCharge } from "@/modules/core/sales/client";
import { PaymentPicker, rememberMethod, usePayment } from "@/modules/core/sales/components/payment-picker";
import { QuickSaleSheet } from "@/modules/core/sales/components/quick-sale-sheet";
import type { CatalogItem } from "@/modules/core/sales/types";
import { queueErrorMessage, useQueue, useQueueAction } from "../client";
import { minutesSince, nextFor } from "../estimate";
import type { QueueVisit, ServiceOption } from "../types";
import { ServicePicker, StaffStatusBadge, Ticket } from "./bits";

/** Cómo terminó el barbero la última vez en este celular: ese botón queda como principal. */
const FINISH_PREF_KEY = "glod:barber-finish";
type FinishPref = "charge" | "send";

function readFinishPref(): FinishPref {
  if (typeof window === "undefined") return "send";
  return window.localStorage.getItem(FINISH_PREF_KEY) === "charge" ? "charge" : "send";
}

/** Vibra cuando aparece alguien nuevo para este barbero (si el celular lo permite). */
function useBuzzOnNew(ids: string[]) {
  const seen = useRef<Set<string> | null>(null);
  useEffect(() => {
    if (seen.current && ids.some((id) => !seen.current!.has(id)) && typeof navigator !== "undefined" && "vibrate" in navigator) {
      navigator.vibrate([180, 80, 180]);
    }
    seen.current = new Set(ids);
  }, [ids]);
}

/** "Mi fila" (2.1): lo que tiene que hacer el barbero, con el botón principal siempre a mano. */
export function MyQueue({ branchId, orgId, staffId, services, catalog, canCharge, showDaySummary }: {
  branchId: string; orgId: string; staffId: string; services: ServiceOption[];
  /** Servicios y productos para registrar y cobrar desde el celular. */
  catalog: CatalogItem[];
  /** El dueño permite que el barbero cobre (barber_can_charge). */
  canCharge: boolean;
  /** "Hoy: Gs. X · Meta N%" (plan Pro). */
  showDaySummary: boolean;
}) {
  const query = useQueue(branchId);
  const action = useQueueAction(branchId);
  const day = useMyDay(staffId, showDaySummary);
  const [registering, setRegistering] = useState(false);
  const visits = query.data?.visits ?? [];
  const upcoming = visits
    .filter((v) => v.status === "waiting" && (v.requested_staff_id === null || v.requested_staff_id === staffId))
    .sort((a, b) => a.ticket_no - b.ticket_no);
  useBuzzOnNew(upcoming.map((v) => v.id));

  if (query.isPending) return <LoadingState className="p-4" rows={3} />;
  if (query.isError) return <div className="p-4"><ErrorState onRetry={() => query.refetch()} /></div>;

  const { staff } = query.data;
  const me = staff.find((s) => s.id === staffId);
  if (!me) {
    return <div className="p-4"><EmptyState title="No estás activo en esta sucursal" description="Pedile al encargado que te active en el equipo." /></div>;
  }
  const now = new Date();
  const current = visits.find((v) => v.served_by_staff_id === staffId && (v.status === "called" || v.status === "in_service"));
  const next = nextFor(staffId, visits);
  const resting = me.status === "break" || me.status === "off";

  return (
    <main className="flex flex-1 flex-col gap-5 p-4 pb-44">
      <header className="flex items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-headline-lg uppercase">Hola, {me.display_name}</h1>
          {day.data ? (
            <p className="text-label-lg text-on-blue-muted">
              Hoy: {formatGs(day.data.revenue_gs)}
              {pct(day.data.revenue_gs, day.data.goal_gs) !== null ? ` · Meta ${pct(day.data.revenue_gs, day.data.goal_gs)}%` : ""}
            </p>
          ) : null}
        </div>
        <StaffStatusBadge status={current ? (current.status === "called" ? "called" : "busy") : me.status === "busy" ? "available" : me.status} />
      </header>

      <section aria-labelledby="ahora-title" className="flex flex-col gap-3">
        <h2 id="ahora-title" className="font-display text-headline-md uppercase">Atendiendo ahora</h2>
        {current ? (
          <CurrentCard key={current.id} visit={current} branchId={branchId} services={services} now={now} pending={action.isPending}
            canCharge={canCharge}
            onStart={() => action.mutate({ fn: "start_visit", args: { _visit: current.id } })}
            onNoShow={() => action.mutate({ fn: "mark_no_show", args: { _visit: current.id } })}
            onRequeue={() => action.mutate({ fn: "requeue_visit", args: { _visit: current.id } })}
            onSend={(ids) => action.mutate(
              { fn: "finish_visit", args: { _visit: current.id, _items: ids.map((id) => ({ service_id: id })) } },
              { onSuccess: () => toast.success(`#${current.ticket_no} enviado a caja`) },
            )}
          />
        ) : (
          <p className="rounded-2xl border border-dashed border-app-border p-5 text-center text-body-md text-on-blue-muted">
            {resting ? "Estás en descanso." : "No estás atendiendo a nadie."}
          </p>
        )}
      </section>

      <section aria-labelledby="proximos-title" className="flex flex-col gap-3">
        <h2 id="proximos-title" className="font-display text-headline-md uppercase">Próximos para vos</h2>
        {upcoming.length === 0 ? (
          <p className="text-body-md text-on-blue-muted">Nadie esperando por ahora.</p>
        ) : (
          <ol className="flex flex-col gap-2">
            {upcoming.map((v) => (
              <li key={v.id} className="flex items-center gap-3 rounded-2xl bg-surface p-3 text-text-main">
                <Ticket no={v.ticket_no} size="md" className={v.requested_staff_id ? "" : "text-text-main"} />
                <div className="flex flex-1 flex-col">
                  <span className="text-body-lg">{v.customer_name}</span>
                  <span className="text-label-sm text-text-muted">
                    {v.requested_staff_id ? "Te pidió" : "Cualquiera"}
                    {services.find((s) => s.id === v.estimated_service_id) ? ` · ${services.find((s) => s.id === v.estimated_service_id)!.name}` : ""}
                  </span>
                </div>
                <span className="text-label-sm tabular-nums text-text-muted">{minutesSince(v.created_at, now)} min</span>
              </li>
            ))}
          </ol>
        )}
      </section>

      {!current ? (
        <div className="fixed inset-x-0 bottom-0 z-30 flex flex-col gap-2 bg-app-bg/95 p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] backdrop-blur-sm">
          {resting ? (
            <Button size="touch-lg" className="w-full" disabled={action.isPending}
              onClick={() => action.mutate({ fn: "set_staff_status", args: { _staff: staffId, _status: "available" } })}>
              Volver a atender
            </Button>
          ) : (
            <>
              {next ? (
                <Button size="touch-lg" className="w-full bg-surface text-primary hover:bg-surface-tint" disabled={action.isPending}
                  onClick={() => action.mutate({ fn: "call_next", args: { _staff: staffId, _start: true } }, {
                    onSuccess: (v) => (v ? toast.success(`Atendiendo a #${v.ticket_no} ${v.customer_name}`) : toast("No hay nadie esperando")),
                  })}>
                  <Megaphone strokeWidth={1.75} /> Atender #{next.ticket_no} · {next.customer_name}
                </Button>
              ) : (
                <Button size="touch-lg" className="w-full bg-surface text-primary hover:bg-surface-tint" disabled={action.isPending}
                  onClick={() => action.mutate({ fn: "start_walk_in", args: { _staff: staffId } }, {
                    onSuccess: (v) => v && toast.success(`Atendiendo · turno #${v.ticket_no}`),
                  })}>
                  <Plus strokeWidth={1.75} /> Atender cliente
                </Button>
              )}
              <div className="flex items-center justify-center gap-2">
                {canCharge ? (
                  <button type="button" onClick={() => setRegistering(true)}
                    className="flex h-12 items-center justify-center gap-2 px-3 text-label-lg text-on-blue-muted">
                    <Receipt className="size-4" strokeWidth={1.75} /> Registrar atención
                  </button>
                ) : null}
                <button type="button" disabled={action.isPending}
                  onClick={() => action.mutate({ fn: "set_staff_status", args: { _staff: staffId, _status: "break" } })}
                  className="flex h-12 items-center justify-center gap-2 px-3 text-label-lg text-on-blue-muted">
                  <Coffee className="size-4" strokeWidth={1.75} /> Tomar descanso
                </button>
              </div>
            </>
          )}
        </div>
      ) : null}

      {registering ? (
        <QuickSaleSheet open onOpenChange={(o) => !o && setRegistering(false)} branchId={branchId} orgId={orgId}
          catalog={catalog} staff={[{ id: staffId, name: me.display_name }]} me={staffId} canOpenCash={false} />
      ) : null}
    </main>
  );
}

/** Recién llamado y empezado de un toque (no "sin espera"): todavía puede ser que no haya venido. */
function justCalled(v: QueueVisit, now: Date) {
  return v.status === "in_service" && v.called_at !== null && v.started_at === v.called_at && minutesSince(v.called_at, now) < 5;
}

function CurrentCard({ visit, branchId, services, now, pending, canCharge, onStart, onNoShow, onRequeue, onSend }: {
  visit: QueueVisit;
  branchId: string;
  services: ServiceOption[];
  now: Date;
  pending: boolean;
  canCharge: boolean;
  onStart: () => void;
  onNoShow: () => void;
  onRequeue: () => void;
  onSend: (serviceIds: string[]) => void;
}) {
  const [selected, setSelected] = useState<string[]>(visit.estimated_service_id ? [visit.estimated_service_id] : []);
  const [charging, setCharging] = useState(false);
  const [pref, setPref] = useState<FinishPref>(readFinishPref);
  const toggle = (id: string) => setSelected((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]));
  const total = services.filter((s) => selected.includes(s.id)).reduce((n, s) => n + s.priceGs, 0);
  const remember = (p: FinishPref) => { setPref(p); window.localStorage.setItem(FINISH_PREF_KEY, p); };
  const chargeFirst = canCharge && pref === "charge";
  const walkIn = visit.called_at === null;

  const send = (
    <Button key="send" size={chargeFirst ? "touch" : "touch-lg"} variant={chargeFirst ? "secondary" : "default"} className="w-full"
      disabled={pending || selected.length === 0} onClick={() => { remember("send"); onSend(selected); }}>
      <Send strokeWidth={1.75} /> Enviar a caja
    </Button>
  );
  const charge = canCharge ? (
    <Button key="charge" size={chargeFirst ? "touch-lg" : "touch"} variant={chargeFirst ? "default" : "secondary"} className="w-full"
      disabled={pending || selected.length === 0} onClick={() => setCharging(true)}>
      <Receipt strokeWidth={1.75} /> Cobrar {formatGs(total)}
    </Button>
  ) : null;

  return (
    <article aria-label="Turno actual" className="flex flex-col gap-4 rounded-2xl bg-surface p-4 text-text-main">
      <div className="flex items-center gap-3">
        <Ticket no={visit.ticket_no} />
        <div className="flex-1">
          <p className="font-display text-headline-md">{visit.customer_name}</p>
          <p className="text-label-sm text-text-muted">
            {visit.status === "called" ? "Lo llamaste: esperá que se siente"
              : `${walkIn ? "Sin espera · " : ""}En atención · ${visit.started_at ? minutesSince(visit.started_at, now) : 0} min`}
          </p>
        </div>
      </div>

      {visit.status === "called" ? (
        <div className="flex flex-col gap-2">
          <Button size="touch-lg" disabled={pending} onClick={onStart}>Empezar</Button>
          <div className="grid grid-cols-2 gap-2">
            <Button size="touch" variant="secondary" disabled={pending} onClick={onRequeue}>Volver a la fila</Button>
            <Button size="touch" variant="destructive" disabled={pending} onClick={onNoShow}>No vino</Button>
          </div>
        </div>
      ) : (
        <>
          {justCalled(visit, now) ? (
            <div className="flex flex-wrap items-center gap-2 text-label-lg">
              <span className="text-text-muted">¿No aparece?</span>
              <Button size="touch" variant="ghost" disabled={pending} onClick={onRequeue}>Volver a la fila</Button>
              <Button size="touch" variant="ghost" className="text-danger" disabled={pending} onClick={onNoShow}>No vino</Button>
            </div>
          ) : null}
          <div className="flex flex-col gap-2">
            <span className="text-label-sm uppercase tracking-wide text-text-muted">¿Qué le hiciste?</span>
            <ServicePicker services={services} selected={selected} onToggle={toggle} />
          </div>
          <div className="flex flex-col gap-2 border-t border-border-subtle pt-4">
            <div className="flex items-baseline justify-between">
              <p className="text-label-sm text-text-muted">Total</p>
              <p className="num text-headline-lg">{formatGs(total)}</p>
            </div>
            <div className={cn("flex flex-col gap-2")}>{chargeFirst ? [charge, send] : [send, charge]}</div>
          </div>
        </>
      )}

      {charging ? (
        <BarberCharge visit={visit} branchId={branchId} serviceIds={selected} total={total}
          onDone={() => { remember("charge"); setCharging(false); }} onClose={() => setCharging(false)} />
      ) : null}
    </article>
  );
}

/** Cobrar desde el celular del barbero: medio de pago y confirmar (termina y cobra en un paso). */
function BarberCharge({ visit, branchId, serviceIds, total, onDone, onClose }: {
  visit: QueueVisit; branchId: string; serviceIds: string[]; total: number; onDone: () => void; onClose: () => void;
}) {
  const payment = usePayment(total);
  const charge = useCharge(branchId);
  const [cashClosed, setCashClosed] = useState(false);
  return (
    <FormDialog open onOpenChange={(o) => !o && onClose()} title={`Cobrar #${visit.ticket_no}`} description={visit.customer_name}
      submitLabel={payment.error ?? payment.label} canSubmit={!payment.error && !cashClosed} pending={charge.isPending}
      onSubmit={() => charge.mutate({ fn: "finish_and_charge", args: {
        _visit: visit.id, _items: serviceIds.map((id) => ({ service_id: id })),
        _payments: payment.effectiveRows.map((r) => ({ method: r.method, amount: r.amountGs, tendered: r.method === "cash" ? r.tenderedGs : null })),
      } }, {
        onSuccess: (data) => { rememberMethod(payment.effectiveRows); chargedToast(`#${visit.ticket_no} ${visit.customer_name}`, data); onDone(); },
        onError: (e) => (isCashClosed(e) ? setCashClosed(true) : toast.error(queueErrorMessage(e as Error & { code?: string }))),
      })}>
      <div className="flex items-center justify-between rounded-xl bg-surface-tint px-4 py-2">
        <span className="text-label-lg uppercase">Total</span>
        <span className="num text-display-kpi-mobile text-primary">{formatGs(total)}</span>
      </div>
      <PaymentPicker payment={payment} idPrefix="barber-pay" />
      {cashClosed ? (
        <p role="alert" className="rounded-xl bg-danger-bg p-4 text-body-md text-on-danger-bg">
          La caja está cerrada. Pedile al encargado que la abra, o tocá «Enviar a caja» y lo cobran en el mostrador.
        </p>
      ) : null}
    </FormDialog>
  );
}
