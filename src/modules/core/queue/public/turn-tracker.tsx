"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useMutation, useQuery } from "@tanstack/react-query";
import { CircleX, PartyPopper } from "lucide-react";
import { z } from "zod";
import { ErrorState, LoadingState } from "@/components/states/states";
import { Button } from "@/components/ui/button";
import { formatWait } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { createClient } from "@/lib/supabase/client";

const statusSchema = z.object({
  ticket_no: z.number(),
  name: z.string(),
  status: z.enum(["waiting", "called", "in_service", "pending_payment", "done", "cancelled", "no_show"]),
  org_name: z.string(),
  slug: z.string(),
  branch_name: z.string(),
  requested_staff: z.string().nullable(),
  served_by: z.object({ name: z.string(), chair: z.string().nullable() }).nullable(),
  ahead: z.number().nullable(),
  wait_min: z.number().nullable(),
  now_serving: z.object({ ticket_no: z.number(), chair: z.string().nullable() }).nullable(),
  is_today: z.boolean(),
  can_cancel: z.boolean(),
});

export type PublicTurn = z.infer<typeof statusSchema>;

const BADGE: Record<string, { label: string; cls: string }> = {
  waiting: { label: "En fila", cls: "bg-success-bg text-on-success-bg" },
  called: { label: "¡Te llaman!", cls: "bg-info-bg text-on-info-bg" },
  in_service: { label: "En atención", cls: "bg-info-bg text-on-info-bg" },
  pending_payment: { label: "Atendido", cls: "bg-neutral-bg text-on-neutral-bg" },
  done: { label: "Atendido", cls: "bg-neutral-bg text-on-neutral-bg" },
  cancelled: { label: "Cancelado", cls: "bg-danger-bg text-on-danger-bg" },
  no_show: { label: "Perdido", cls: "bg-danger-bg text-on-danger-bg" },
};

/** Seguimiento en vivo del turno (3.3). Se actualiza cada 5 s; vibra cuando lo llaman. */
export function TurnTracker({ token }: { token: string }) {
  const q = useQuery({
    queryKey: ["turn", token],
    queryFn: async () => {
      const { data, error } = await createClient().rpc("get_visit_status", { _token: token });
      if (error) throw error;
      return data ? statusSchema.parse(data) : null;
    },
    refetchInterval: 5_000,
    refetchOnWindowFocus: true,
  });
  const cancel = useMutation({
    mutationFn: async () => {
      const { error } = await createClient().rpc("cancel_visit_by_token", { _token: token });
      if (error) throw error;
    },
    onSettled: () => q.refetch(),
  });

  // Aviso al pasar a "llamado": vibración (si el celular lo permite) y título de la pestaña.
  const prev = useRef<string | null>(null);
  const [alerted, setAlerted] = useState(false);
  const status = q.data?.status ?? null;
  useEffect(() => {
    if (status === "called" && prev.current && prev.current !== "called") {
      navigator.vibrate?.([300, 150, 300, 150, 600]);
      setAlerted(true); // aviso único al cambiar de estado
    }
    if (status) document.title = status === "called" ? "¡Te toca! · Glød" : "Tu turno · Glød";
    prev.current = status;
  }, [status]);

  if (q.isPending) return <LoadingState rows={2} />;
  if (q.isError) return <ErrorState onRetry={() => q.refetch()} />;
  const t = q.data;
  if (!t) return <ErrorState title="No encontramos tu turno" description="El enlace no es válido. Pedí tu número de nuevo." />;
  return <TurnTrackerView turn={t} alerted={alerted} cancelPending={cancel.isPending}
    onCancel={() => confirm("¿Seguro que no vas a poder ir? Tu número se libera.") && cancel.mutate()} />;
}

export function TurnTrackerView({ turn: t, alerted = false, cancelPending = false, onCancel }: {
  turn: PublicTurn;
  alerted?: boolean;
  cancelPending?: boolean;
  onCancel?: () => void;
}) {
  const called = t.status === "called";
  const badge = BADGE[t.status];

  return (
    <div className="flex flex-1 flex-col gap-5">
      <header className="flex items-start justify-between gap-3">
        <div>
          <p className="text-label-sm uppercase tracking-wider text-on-blue-muted">{t.org_name} · {t.branch_name}</p>
          <h1 className="font-display text-headline-lg uppercase">Seguimiento en vivo</h1>
        </div>
        <span className={cn("rounded-full px-3 py-1 text-label-sm", badge.cls)}>{badge.label}</span>
      </header>

      <section aria-label="Tu turno" aria-live="polite"
        className={cn("flex flex-col items-center gap-4 rounded-2xl p-6 text-center", called ? "bg-primary text-primary-foreground" : "bg-surface text-text-main")}>
        <p className="text-label-lg uppercase tracking-wider opacity-80">{called ? "¡Te toca!" : "Tu número"}</p>
        <p className={cn("num font-bold leading-none", called ? "text-[140px]" : "text-[120px] text-primary")}>#{t.ticket_no}</p>
        {t.status === "waiting" ? (
          <div className="w-full rounded-xl bg-surface-tint p-4">
            <p className="font-display text-headline-md uppercase">
              {t.ahead === 0 ? "Sos el próximo" : `Faltan ${t.ahead} ${t.ahead === 1 ? "persona" : "personas"}`}
            </p>
            <p className="text-body-md text-text-muted">
              {(t.wait_min ?? 0) > 0 ? `Espera ${formatWait(t.wait_min ?? 0)}` : "Te llaman en cualquier momento"}
              {t.requested_staff ? ` · Barbero: ${t.requested_staff}` : " · Con el primero libre"}
            </p>
          </div>
        ) : called ? (
          <p className="font-display text-headline-lg uppercase">
            Pasá {t.served_by?.chair ? `al ${t.served_by.chair}` : "al sillón"}{t.served_by ? ` · ${t.served_by.name}` : ""}
          </p>
        ) : t.status === "in_service" ? (
          <p className="text-body-lg">Te está atendiendo {t.served_by?.name}. ¡Que quede bien!</p>
        ) : t.status === "pending_payment" || t.status === "done" ? (
          <p className="flex items-center gap-2 text-body-lg"><PartyPopper className="size-5" /> ¡Gracias por venir!</p>
        ) : t.status === "cancelled" ? (
          <p className="text-body-lg">Cancelaste este turno.</p>
        ) : (
          <p className="text-body-lg">Te llamaron y no estabas. Pedí un número nuevo si todavía querés.</p>
        )}
        {t.status === "waiting" && t.now_serving ? (
          <p className="flex w-full items-center justify-between border-t border-border-subtle pt-3 text-label-lg">
            <span className="text-text-muted">Atendiendo ahora:</span>
            <span className="num text-headline-md text-primary">#{t.now_serving.ticket_no}{t.now_serving.chair ? ` · ${t.now_serving.chair}` : ""}</span>
          </p>
        ) : null}
        {alerted && called ? <p className="text-label-lg">Acercate al mostrador.</p> : null}
      </section>

      <div className="mt-auto flex flex-col gap-3">
        {t.can_cancel ? (
          <Button variant="destructive" size="touch-lg" className="bg-danger-bg text-on-danger-bg hover:bg-danger-bg/90" disabled={cancelPending}
            onClick={onCancel}>
            <CircleX strokeWidth={1.75} /> No voy a poder ir (cancelar turno)
          </Button>
        ) : null}
        {["cancelled", "no_show", "done", "pending_payment"].includes(t.status) ? (
          <Link href={`/b/${t.slug}`} className="text-center text-body-md underline underline-offset-4">Sacar otro número</Link>
        ) : null}
        <p className="text-center text-label-sm text-on-blue-muted">Esta página se actualiza sola. Dejala abierta.</p>
      </div>
    </div>
  );
}
