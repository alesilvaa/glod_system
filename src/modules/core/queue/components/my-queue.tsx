"use client";

import { useState } from "react";
import { Coffee, Megaphone, Send } from "lucide-react";
import { toast } from "sonner";
import { EmptyState, ErrorState, LoadingState } from "@/components/states/states";
import { Button } from "@/components/ui/button";
import { formatGs } from "@/lib/money";
import { useMyDay } from "@/modules/core/reports/my-day";
import { pct } from "@/modules/core/reports/types";
import { useQueue, useQueueAction } from "../client";
import { minutesSince, nextFor } from "../estimate";
import type { QueueVisit, ServiceOption } from "../types";
import { ServicePicker, StaffStatusBadge, Ticket } from "./bits";

/** "Mi fila" (2.1): lo que tiene que hacer el barbero, con el botón principal siempre a mano. */
export function MyQueue({ branchId, staffId, services, showDaySummary }: {
  branchId: string; staffId: string; services: ServiceOption[];
  /** "Hoy: Gs. X · Meta N%" (plan Pro). */
  showDaySummary: boolean;
}) {
  const query = useQueue(branchId);
  const action = useQueueAction(branchId);
  const day = useMyDay(staffId, showDaySummary);

  if (query.isPending) return <LoadingState className="p-4" rows={3} />;
  if (query.isError) return <div className="p-4"><ErrorState onRetry={() => query.refetch()} /></div>;

  const { visits, staff } = query.data;
  const me = staff.find((s) => s.id === staffId);
  if (!me) {
    return <div className="p-4"><EmptyState title="No estás activo en esta sucursal" description="Pedile al encargado que te active en el equipo." /></div>;
  }
  const now = new Date();
  const current = visits.find((v) => v.served_by_staff_id === staffId && (v.status === "called" || v.status === "in_service"));
  const upcoming = visits
    .filter((v) => v.status === "waiting" && (v.requested_staff_id === null || v.requested_staff_id === staffId))
    .sort((a, b) => a.ticket_no - b.ticket_no);
  const next = nextFor(staffId, visits);
  const resting = me.status === "break" || me.status === "off";

  return (
    <main className="flex flex-1 flex-col gap-5 p-4 pb-40">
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
        <StaffStatusBadge status={current?.status === "called" ? "called" : me.status} />
      </header>

      <section aria-labelledby="ahora-title" className="flex flex-col gap-3">
        <h2 id="ahora-title" className="font-display text-headline-md uppercase">Atendiendo ahora</h2>
        {current ? (
          <CurrentCard key={current.id} visit={current} services={services} now={now} pending={action.isPending}
            onStart={() => action.mutate({ fn: "start_visit", args: { _visit: current.id } })}
            onNoShow={() => action.mutate({ fn: "mark_no_show", args: { _visit: current.id } })}
            onRequeue={() => action.mutate({ fn: "requeue_visit", args: { _visit: current.id } })}
            onFinish={(ids) => action.mutate(
              { fn: "finish_visit", args: { _visit: current.id, _items: ids.map((id) => ({ service_id: id })) } },
              { onSuccess: () => toast.success(`#${current.ticket_no} enviado a cobro`) },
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
              <Button size="touch-lg" className="w-full bg-surface text-primary hover:bg-surface-tint" disabled={action.isPending || !next}
                onClick={() => action.mutate({ fn: "call_next", args: { _staff: staffId } }, {
                  onSuccess: (v) => (v ? toast.success(`Llamaste a #${v.ticket_no} ${v.customer_name}`) : toast("No hay nadie esperando")),
                })}>
                <Megaphone strokeWidth={1.75} /> {next ? `Llamar siguiente (#${next.ticket_no})` : "Nadie esperando"}
              </Button>
              <button type="button" disabled={action.isPending}
                onClick={() => action.mutate({ fn: "set_staff_status", args: { _staff: staffId, _status: "break" } })}
                className="flex h-10 items-center justify-center gap-2 text-label-lg text-on-blue-muted">
                <Coffee className="size-4" strokeWidth={1.75} /> Tomar descanso
              </button>
            </>
          )}
        </div>
      ) : null}
    </main>
  );
}

function CurrentCard({ visit, services, now, pending, onStart, onNoShow, onRequeue, onFinish }: {
  visit: QueueVisit;
  services: ServiceOption[];
  now: Date;
  pending: boolean;
  onStart: () => void;
  onNoShow: () => void;
  onRequeue: () => void;
  onFinish: (serviceIds: string[]) => void;
}) {
  const [selected, setSelected] = useState<string[]>(visit.estimated_service_id ? [visit.estimated_service_id] : []);
  const toggle = (id: string) => setSelected((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]));
  const total = services.filter((s) => selected.includes(s.id)).reduce((n, s) => n + s.priceGs, 0);

  return (
    <article aria-label="Turno actual" className="flex flex-col gap-4 rounded-2xl bg-surface p-4 text-text-main">
      <div className="flex items-center gap-3">
        <Ticket no={visit.ticket_no} />
        <div className="flex-1">
          <p className="font-display text-headline-md">{visit.customer_name}</p>
          <p className="text-label-sm text-text-muted">
            {visit.status === "called" ? "Lo llamaste: esperá que se siente" : `En atención · ${visit.started_at ? minutesSince(visit.started_at, now) : 0} min`}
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
          <div className="flex flex-col gap-2">
            <span className="text-label-sm uppercase tracking-wide text-text-muted">¿Qué le hiciste?</span>
            <ServicePicker services={services} selected={selected} onToggle={toggle} />
          </div>
          <div className="flex items-center justify-between gap-3 border-t border-border-subtle pt-4">
            <div>
              <p className="text-label-sm text-text-muted">Total parcial</p>
              <p className="num text-headline-lg">{formatGs(total)}</p>
            </div>
            <Button size="touch-lg" disabled={pending || selected.length === 0} onClick={() => onFinish(selected)}>
              <Send strokeWidth={1.75} /> Enviar a cobro
            </Button>
          </div>
        </>
      )}
    </article>
  );
}
