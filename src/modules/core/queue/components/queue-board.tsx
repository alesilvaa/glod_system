"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Coffee, Megaphone, Pencil, Plus, Receipt, UserX, Wallet } from "lucide-react";
import { toast } from "sonner";
import { EmptyState, ErrorState, LoadingState } from "@/components/states/states";
import { Button } from "@/components/ui/button";
import { formatGs } from "@/lib/money";
import { QuickSaleSheet } from "@/modules/core/sales/components/quick-sale-sheet";
import type { CatalogItem } from "@/modules/core/sales/types";
import { useQueue, useQueueAction } from "../client";
import { DEFAULT_DURATION_MIN, estimateWaits, minutesSince, nextFor } from "../estimate";
import type { QueueStaff, QueueState, QueueVisit, ServiceOption } from "../types";
import { Chip, StaffStatusBadge, Ticket, WaitChip, staffName } from "./bits";
import { EditVisitDialog } from "./edit-visit-dialog";
import { FinishDialog } from "./finish-dialog";
import { NewVisitDialog } from "./new-visit-dialog";

export function QueueBoard({ orgId, branch, orgName, services, catalog }: {
  orgId: string;
  branch: { id: string; name: string };
  orgName: string;
  services: ServiceOption[];
  /** Servicios y productos para "Registrar atención". */
  catalog: CatalogItem[];
}) {
  const query = useQueue(branch.id);
  const [newOpen, setNewOpen] = useState(false);

  if (query.isPending) return <LoadingState className="p-6" />;
  if (query.isError) return <div className="p-6"><ErrorState onRetry={() => query.refetch()} /></div>;

  return (
    <Board state={query.data} orgId={orgId} branch={branch} orgName={orgName} services={services} catalog={catalog} newOpen={newOpen} setNewOpen={setNewOpen} />
  );
}

function Board({ state, orgId, branch, orgName, services, catalog, newOpen, setNewOpen }: {
  orgId: string;
  catalog: CatalogItem[];
  state: QueueState;
  branch: { id: string; name: string };
  orgName: string;
  services: ServiceOption[];
  newOpen: boolean;
  setNewOpen: (o: boolean) => void;
}) {
  const action = useQueueAction(branch.id);
  const [finishing, setFinishing] = useState<QueueVisit | null>(null);
  const [editing, setEditing] = useState<QueueVisit | null>(null);
  const [registering, setRegistering] = useState(false);
  const router = useRouter();
  const now = new Date();
  const durationById = useMemo(() => new Map(services.map((s) => [s.id, s.durationMin])), [services]);
  const priceById = useMemo(() => new Map(services.map((s) => [s.id, s.priceGs])), [services]);
  const durationOf = (id: string | null) => (id && durationById.get(id)) || DEFAULT_DURATION_MIN;

  const waiting = state.visits.filter((v) => v.status === "waiting");
  const toCharge = state.visits.filter((v) => v.status === "pending_payment");
  const serviceName = (id: string | null) => services.find((s) => s.id === id)?.name;

  /** Espera si entrara alguien nuevo ahora (para el diálogo). */
  const estimateFor = (staffId: string | null, serviceId: string | null) => {
    const probe: QueueVisit = {
      id: "__nuevo__", ticket_no: Number.MAX_SAFE_INTEGER, customer_name: "", status: "waiting",
      requested_staff_id: staffId, served_by_staff_id: null, estimated_service_id: serviceId, created_at: now.toISOString(),
      called_at: null, started_at: null, finished_at: null, cancelled_at: null, items: [],
    };
    return estimateWaits({ visits: [...state.visits, probe], staff: state.staff, durationOf, now }).get("__nuevo__") ?? 0;
  };

  function retire(v: QueueVisit) {
    action.mutate({ fn: "cancel_visit", args: { _visit: v.id } }, {
      onSuccess: () => toast(`#${v.ticket_no} ${v.customer_name} se retiró`, {
        duration: 6000,
        action: { label: "Deshacer", onClick: () => action.mutate({ fn: "undo_cancel_visit", args: { _visit: v.id } }) },
      }),
    });
  }

  return (
    <main className="grid flex-1 grid-cols-[minmax(0,1fr)] items-start gap-6 p-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:p-6">
      <section aria-labelledby="fila-title" className="flex flex-col gap-4">
        <header className="flex items-center justify-between gap-3">
          <h1 id="fila-title" className="flex items-center gap-3 font-display text-headline-lg uppercase">
            En espera
            <span className="num flex size-8 items-center justify-center rounded-full bg-surface text-headline-sm text-primary">{waiting.length}</span>
          </h1>
          <div className="flex flex-wrap justify-end gap-2">
            <Button size="touch" variant="secondary" onClick={() => setRegistering(true)}>
              <Receipt strokeWidth={1.75} /> Registrar atención
            </Button>
            <Button size="touch" className="bg-surface text-primary hover:bg-surface-tint" onClick={() => setNewOpen(true)}>
              <Plus strokeWidth={1.75} /> Dar número
            </Button>
          </div>
        </header>

        {waiting.length === 0 ? (
          <EmptyState title="No hay nadie esperando" description="Cuando llegue un cliente, tocá «Dar número». Si el local está vacío, el barbero lo atiende directo con «Atender ya»." />
        ) : (
          <ol className="flex flex-col gap-3" aria-label="Turnos en espera">
            {waiting.map((v) => {
              const mins = minutesSince(v.created_at, now);
              return (
                <li key={v.id} className="flex items-center gap-2 rounded-2xl bg-surface p-3 text-text-main sm:gap-4 lg:p-4">
                  <Ticket no={v.ticket_no} />
                  <div className="flex min-w-0 flex-1 flex-col gap-1">
                    <p className="truncate">
                      <span className="font-display text-headline-md">{v.customer_name}</span>
                      <span className="text-label-lg text-text-muted">
                        {" · "}{v.requested_staff_id ? `Pidió a ${staffName(state.staff, v.requested_staff_id)}` : "Cualquiera"}
                      </span>
                    </p>
                    {serviceName(v.estimated_service_id) ? <div><Chip>{serviceName(v.estimated_service_id)}</Chip></div> : null}
                  </div>
                  <WaitChip minutes={mins} />
                  <Button variant="ghost" size="icon-touch" aria-label={`Editar turno #${v.ticket_no}`} onClick={() => setEditing(v)}>
                    <Pencil strokeWidth={1.75} />
                  </Button>
                  <Button variant="ghost" size="touch" className="text-danger" aria-label={`Se retiró #${v.ticket_no}`} onClick={() => retire(v)}>
                    <UserX strokeWidth={1.75} /> <span className="hidden sm:inline">Se retiró</span>
                  </Button>
                </li>
              );
            })}
          </ol>
        )}

        {toCharge.length > 0 ? (
          <section aria-labelledby="cobro-title" className="mt-2 flex flex-col gap-2">
            <h2 id="cobro-title" className="flex items-center gap-2 font-display text-headline-md uppercase">
              <Wallet className="size-5" strokeWidth={1.75} /> Listos para cobrar
            </h2>
            <ul className="divide-y divide-border-subtle overflow-hidden rounded-2xl bg-surface text-text-main">
              {toCharge.map((v) => {
                const total = v.items.reduce((n, i) => n + (i.service_id ? (priceById.get(i.service_id) ?? 0) * i.qty : 0), 0);
                return (
                  <li key={v.id}>
                    <Link href={`/mostrador/cobro?visita=${v.id}`} aria-label={`Cobrar #${v.ticket_no} ${v.customer_name}`}
                      className="flex min-h-14 items-center gap-3 px-4 py-3 hover:bg-surface-tint">
                      <Ticket no={v.ticket_no} size="md" />
                      <span className="flex-1">{v.customer_name} · <span className="text-text-muted">{staffName(state.staff, v.served_by_staff_id)}</span></span>
                      <span className="num text-headline-md">{formatGs(total)}</span>
                      <span className="text-label-lg text-primary">Cobrar →</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        ) : null}
      </section>

      <section aria-labelledby="barberos-title" className="flex flex-col gap-4">
        <h2 id="barberos-title" className="font-display text-headline-lg uppercase">Barberos</h2>
        {state.staff.length === 0 ? (
          <EmptyState title="No hay barberos en esta sucursal" description="Cargalos desde Catálogo y equipo." />
        ) : (
          state.staff.map((s) => (
            <BarberCard key={s.id} staff={s} visits={state.visits} now={now} pending={action.isPending}
              onWalkIn={() => action.mutate({ fn: "start_walk_in", args: { _staff: s.id } }, {
                onSuccess: (v) => v && toast.success(`${s.display_name} atiende · turno #${v.ticket_no}`),
              })}
              onCall={() => action.mutate({ fn: "call_next", args: { _staff: s.id } }, {
                onSuccess: (v) => (v ? toast.success(`Llamando a #${v.ticket_no} ${v.customer_name}`) : toast("No hay nadie esperando para " + s.display_name)),
              })}
              onStart={(v) => action.mutate({ fn: "start_visit", args: { _visit: v.id } })}
              onNoShow={(v) => action.mutate({ fn: "mark_no_show", args: { _visit: v.id } })}
              onRequeue={(v) => action.mutate({ fn: "requeue_visit", args: { _visit: v.id } })}
              onFinish={(v) => setFinishing(v)}
              onStatus={(status) => action.mutate({ fn: "set_staff_status", args: { _staff: s.id, _status: status } })}
            />
          ))
        )}
      </section>

      <NewVisitDialog open={newOpen} onOpenChange={setNewOpen} orgId={orgId} branch={branch} orgName={orgName} services={services}
        state={state} estimateFor={estimateFor} />
      <EditVisitDialog key={editing?.id ?? "none-edit"} visit={editing} branchId={branch.id} staff={state.staff} services={services}
        onClose={() => setEditing(null)} />
      <FinishDialog key={finishing?.id ?? "none"} visit={finishing} services={services} pending={action.isPending}
        barberName={staffName(state.staff, finishing?.served_by_staff_id ?? null)} onClose={() => setFinishing(null)}
        onFinish={(ids, chargeHere) => finishing && action.mutate(
          { fn: "finish_visit", args: { _visit: finishing.id, _items: ids.map((id) => ({ service_id: id })) } },
          { onSuccess: () => {
            setFinishing(null);
            if (chargeHere) router.push(`/mostrador/cobro?visita=${finishing.id}`);
            else toast.success(`#${finishing.ticket_no} enviado a cobro`);
          } },
        )} />
      {registering ? (
        <QuickSaleSheet open onOpenChange={(o) => !o && setRegistering(false)} branchId={branch.id} orgId={orgId} catalog={catalog}
          staff={state.staff.filter((s) => s.status !== "off").map((s) => ({ id: s.id, name: s.display_name }))} canOpenCash />
      ) : null}
    </main>
  );
}

function BarberCard({ staff, visits, now, pending, onWalkIn, onCall, onStart, onNoShow, onRequeue, onFinish, onStatus }: {
  staff: QueueStaff;
  visits: QueueVisit[];
  now: Date;
  pending: boolean;
  onWalkIn: () => void;
  onCall: () => void;
  onStart: (v: QueueVisit) => void;
  onNoShow: (v: QueueVisit) => void;
  onRequeue: (v: QueueVisit) => void;
  onFinish: (v: QueueVisit) => void;
  onStatus: (s: "available" | "break") => void;
}) {
  const current = visits.find((v) => v.served_by_staff_id === staff.id && (v.status === "called" || v.status === "in_service"));
  const next = nextFor(staff.id, visits);

  return (
    <article aria-label={staff.display_name} className="flex flex-col gap-4 rounded-2xl bg-surface p-4 text-text-main">
      <header className="flex items-center justify-between gap-3">
        <div>
          <h3 className="font-display text-headline-md">{staff.display_name}</h3>
          {staff.chair_label ? <p className="text-label-sm text-text-muted">{staff.chair_label}</p> : null}
        </div>
        {/* El estado sale de los turnos: "Atendiendo" solo si de verdad tiene a alguien. */}
        <StaffStatusBadge status={current ? (current.status === "called" ? "called" : "busy") : staff.status === "busy" ? "available" : staff.status} />
      </header>

      {current ? (
        <div className="flex flex-col gap-3 rounded-xl bg-surface-tint p-3">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-label-sm text-text-muted">{current.status === "called" ? "Llamado" : "Atendiendo ahora"}</p>
              <p className="num text-headline-md">#{current.ticket_no} · {current.customer_name}</p>
            </div>
            {current.status === "in_service" && current.started_at ? (
              <span className="text-label-lg tabular-nums text-primary">{minutesSince(current.started_at, now)} min</span>
            ) : null}
          </div>
          {current.status === "called" ? (
            <div className="grid grid-cols-3 gap-2">
              <Button size="touch" disabled={pending} onClick={() => onStart(current)}>Empezó</Button>
              <Button size="touch" variant="secondary" disabled={pending} onClick={() => onRequeue(current)}>A la fila</Button>
              <Button size="touch" variant="destructive" disabled={pending} onClick={() => onNoShow(current)}>No vino</Button>
            </div>
          ) : staff.user_id ? (
            <p className="text-label-sm text-text-muted">{staff.display_name} lo termina desde su celular.</p>
          ) : (
            <Button size="touch" variant="secondary" disabled={pending} onClick={() => onFinish(current)}>Terminar y enviar a cobro</Button>
          )}
        </div>
      ) : staff.status === "break" || staff.status === "off" ? (
        <Button size="touch" variant="secondary" disabled={pending} onClick={() => onStatus("available")}>Marcar disponible</Button>
      ) : (
        <div className="flex flex-col gap-2">
          {next ? (
            <Button size="touch-lg" disabled={pending} onClick={onCall} aria-label={`Llamar siguiente para ${staff.display_name}`}>
              <Megaphone strokeWidth={1.75} /> Llamar siguiente (#{next.ticket_no})
            </Button>
          ) : (
            <Button size="touch-lg" variant="secondary" disabled={pending} onClick={onWalkIn} aria-label={`Atender ya con ${staff.display_name}`}>
              <Plus strokeWidth={1.75} /> Atender ya
            </Button>
          )}
          <button type="button" disabled={pending} onClick={() => onStatus("break")}
            className="flex h-10 items-center justify-center gap-2 text-label-lg text-text-muted hover:text-text-main">
            <Coffee className="size-4" strokeWidth={1.75} /> Tomar descanso
          </button>
        </div>
      )}
    </article>
  );
}
