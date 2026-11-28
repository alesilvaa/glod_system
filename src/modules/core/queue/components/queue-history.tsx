"use client";

import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { z } from "zod";
import { EmptyState, ErrorState, LoadingState } from "@/components/states/states";
import { Button } from "@/components/ui/button";
import { formatTime, serviceDate } from "@/lib/dates";
import { formatGs } from "@/lib/money";
import { cn } from "@/lib/utils";
import { createClient } from "@/lib/supabase/client";

const rowSchema = z.object({
  id: z.string(), ticket_no: z.number(), customer_name: z.string(),
  status: z.enum(["waiting", "called", "in_service", "pending_payment", "done", "cancelled", "no_show"]),
  source: z.enum(["counter", "qr", "appointment"]),
  requested_staff: z.string().nullable(), served_by: z.string().nullable(), service: z.string().nullable(),
  created_at: z.string(), called_at: z.string().nullable(), wait_min: z.number().nullable(), service_min: z.number().nullable(),
  items: z.array(z.string()), sale_total_gs: z.number().nullable(),
});
type Row = z.infer<typeof rowSchema>;

const STATUS: Record<Row["status"], { label: string; cls: string; group: Group }> = {
  waiting: { label: "Esperando", cls: "bg-info-bg text-on-info-bg", group: "abiertos" },
  called: { label: "Llamado", cls: "bg-info-bg text-on-info-bg", group: "abiertos" },
  in_service: { label: "En atención", cls: "bg-info-bg text-on-info-bg", group: "abiertos" },
  pending_payment: { label: "Falta cobrar", cls: "bg-danger-bg text-on-danger-bg", group: "atendidos" },
  done: { label: "Cobrado", cls: "bg-success-bg text-on-success-bg", group: "atendidos" },
  cancelled: { label: "Se retiró", cls: "bg-neutral-bg text-on-neutral-bg", group: "perdidos" },
  no_show: { label: "No vino", cls: "bg-neutral-bg text-on-neutral-bg", group: "perdidos" },
};
type Group = "todos" | "atendidos" | "abiertos" | "perdidos";
const GROUP_LABEL: Record<Group, string> = { todos: "Todos", atendidos: "Atendidos", abiertos: "En curso", perdidos: "Se fueron / no vinieron" };

function shiftDay(iso: string, days: number) {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
const fmtDay = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString("es-PY", { weekday: "long", day: "2-digit", month: "2-digit", timeZone: "UTC" });

/** Historial de la fila por día: quién vino, cuánto esperó, quién lo atendió y cuánto se cobró. */
export function QueueHistory({ branchId }: { branchId: string }) {
  const today = serviceDate();
  const [day, setDay] = useState(today);
  const [group, setGroup] = useState<Group>("todos");
  const q = useQuery({
    queryKey: ["history", branchId, day],
    queryFn: async () => {
      const { data, error } = await createClient().rpc("get_queue_day", { _branch: branchId, _date: day });
      if (error) throw error;
      return z.array(rowSchema).parse(data);
    },
  });
  const rows = useMemo(() => (q.data ?? []).filter((r) => group === "todos" || STATUS[r.status].group === group), [q.data, group]);
  const all = q.data ?? [];
  const served = all.filter((r) => STATUS[r.status].group === "atendidos");
  const waits = all.map((r) => r.wait_min).filter((x): x is number => x !== null);
  const avgWait = waits.length ? Math.round(waits.reduce((a, b) => a + b, 0) / waits.length) : null;
  const charged = all.reduce((n, r) => n + (r.sale_total_gs ?? 0), 0);

  return (
    <main className="mx-auto flex w-full max-w-[1200px] flex-1 flex-col gap-5 p-4 lg:p-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-headline-lg uppercase">Historial de la fila</h1>
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="icon-touch" aria-label="Día anterior" className="text-on-app-bg hover:bg-app-bg-elevated" onClick={() => setDay(shiftDay(day, -1))}><ChevronLeft /></Button>
          <input type="date" aria-label="Día" value={day} max={today} onChange={(e) => e.target.value && setDay(e.target.value)}
            className="h-12 rounded-xl bg-surface px-3 text-body-md text-text-main" />
          <Button variant="ghost" size="icon-touch" aria-label="Día siguiente" className="text-on-app-bg hover:bg-app-bg-elevated" disabled={day >= today} onClick={() => setDay(shiftDay(day, 1))}><ChevronRight /></Button>
          {day !== today ? <Button size="touch" variant="secondary" onClick={() => setDay(today)}>Hoy</Button> : null}
        </div>
      </header>
      <p className="-mt-3 text-body-md capitalize text-on-blue-muted">{fmtDay(day)}</p>

      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[["Clientes", String(all.length)], ["Atendidos", String(served.length)], ["Espera promedio", avgWait === null ? "—" : `${avgWait} min`], ["Cobrado por turnos", formatGs(charged)]].map(([k, v]) => (
          <div key={k} className="rounded-2xl bg-surface p-4 text-text-main"><dt className="text-label-lg text-text-muted">{k}</dt><dd className="num text-headline-lg">{v}</dd></div>
        ))}
      </dl>

      <div role="radiogroup" aria-label="Filtrar" className="flex flex-wrap gap-1 self-start rounded-xl border border-app-border bg-app-bg-elevated p-1">
        {(Object.keys(GROUP_LABEL) as Group[]).map((g) => (
          <button key={g} type="button" role="radio" aria-checked={group === g} onClick={() => setGroup(g)}
            className={cn("h-10 rounded-lg px-3 text-label-lg", group === g ? "bg-surface text-primary" : "text-on-app-bg")}>
            {GROUP_LABEL[g]}{g !== "todos" ? ` (${all.filter((r) => STATUS[r.status].group === g).length})` : ""}
          </button>
        ))}
      </div>

      {q.isPending ? <LoadingState rows={3} /> : q.isError ? <ErrorState onRetry={() => q.refetch()} /> : rows.length === 0 ? (
        <EmptyState title={all.length === 0 ? "No hubo turnos ese día" : "Nada con ese filtro"} />
      ) : (
        <ul aria-label="Turnos del día" className="divide-y divide-border-subtle overflow-hidden rounded-2xl bg-surface text-text-main">
          {rows.map((r) => (
            <li key={r.id} className="grid grid-cols-[auto_1fr_auto] items-center gap-x-4 gap-y-1 px-4 py-3 lg:grid-cols-[4rem_1.4fr_1fr_1.4fr_7rem_8rem]">
              <span className="num text-headline-md">#{r.ticket_no}</span>
              <span className="flex min-w-0 flex-col">
                <span className="truncate text-body-lg">{r.customer_name}</span>
                <span className="text-label-sm text-text-muted">Llegó {formatTime(r.created_at)}{r.source === "qr" ? " · por QR" : ""}{r.wait_min !== null ? ` · esperó ${r.wait_min} min` : ""}</span>
              </span>
              <span className={cn("justify-self-end rounded-full px-3 py-1 text-label-sm lg:order-last", STATUS[r.status].cls)}>{STATUS[r.status].label}</span>
              <span className="col-span-3 text-label-lg text-text-muted lg:col-span-1">
                {r.served_by ? `Atendió ${r.served_by}` : r.requested_staff ? `Pidió a ${r.requested_staff}` : "Cualquiera"}
              </span>
              <span className="col-span-3 truncate text-label-lg lg:col-span-1">{r.items.length ? r.items.join(", ") : r.service ?? "—"}</span>
              <span className="num col-span-3 text-headline-sm lg:col-span-1 lg:text-right">{r.sale_total_gs !== null ? formatGs(r.sale_total_gs) : ""}</span>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
