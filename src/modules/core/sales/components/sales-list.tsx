"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Ban } from "lucide-react";
import { toast } from "sonner";
import { EmptyState, ErrorState, LoadingState } from "@/components/states/states";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatTime } from "@/lib/dates";
import { formatGs } from "@/lib/money";
import { cn } from "@/lib/utils";
import { createClient } from "@/lib/supabase/client";
import { METHOD_LABEL, useCashAction, type PaymentMethod } from "@/modules/core/cash/client";

type SaleRow = {
  id: string;
  created_at: string;
  total_gs: number;
  status: "completed" | "voided";
  void_reason: string | null;
  visits: { ticket_no: number; customer_name: string } | null;
  sale_items: { name_snapshot: string; qty: number }[];
  payments: { method: PaymentMethod; amount_gs: number }[];
};

/** Ventas del turno de caja, con anulación para dueño/encargado. */
export function SalesList({ sessionId, canVoid }: { sessionId: string; canVoid: boolean }) {
  const [voiding, setVoiding] = useState<SaleRow | null>(null);
  const query = useQuery({
    queryKey: ["sales", sessionId],
    queryFn: async () => {
      const { data, error } = await createClient()
        .from("sales")
        .select("id, created_at, total_gs, status, void_reason, visits(ticket_no, customer_name), sale_items(name_snapshot, qty), payments(method, amount_gs)")
        .eq("cash_session_id", sessionId)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as unknown as SaleRow[];
    },
    refetchInterval: 15_000,
  });

  return (
    <section aria-labelledby="ventas-title" className="flex flex-col gap-3 rounded-2xl bg-surface p-5 text-text-main">
      <h2 id="ventas-title" className="font-display text-headline-md uppercase">Ventas del turno</h2>
      {query.isPending ? (
        <LoadingState rows={2} />
      ) : query.isError ? (
        <ErrorState onRetry={() => query.refetch()} />
      ) : query.data.length === 0 ? (
        <EmptyState title="Todavía no hay ventas" description="Los cobros de este turno aparecen acá." />
      ) : (
        <ul className="divide-y divide-border-subtle">
          {query.data.map((s) => (
            <li key={s.id} className={cn("flex flex-wrap items-center gap-3 py-3", s.status === "voided" && "opacity-60")}>
              <span className="w-12 text-label-sm tabular-nums text-text-muted">{formatTime(s.created_at)}</span>
              <div className="flex min-w-0 flex-1 flex-col">
                <span className="truncate text-body-md">
                  {s.visits ? `#${s.visits.ticket_no} ${s.visits.customer_name}` : "Venta suelta"} ·{" "}
                  {s.sale_items.map((i) => (i.qty > 1 ? `${i.qty}× ${i.name_snapshot}` : i.name_snapshot)).join(", ")}
                </span>
                <span className="text-label-sm text-text-muted">
                  {s.status === "voided"
                    ? `Anulada: ${s.void_reason}`
                    : s.payments.map((p) => `${METHOD_LABEL[p.method]} ${formatGs(p.amount_gs)}`).join(" + ")}
                </span>
              </div>
              <span className={cn("num text-headline-md", s.status === "voided" && "line-through")}>{formatGs(s.total_gs)}</span>
              {canVoid && s.status === "completed" ? (
                <Button variant="ghost" size="touch" aria-label={`Anular venta de ${formatGs(s.total_gs)}`} onClick={() => setVoiding(s)}>
                  <Ban strokeWidth={1.75} /> Anular
                </Button>
              ) : null}
            </li>
          ))}
        </ul>
      )}
      <VoidDialog key={voiding?.id ?? "none"} sale={voiding} onClose={() => setVoiding(null)} />
    </section>
  );
}

function VoidDialog({ sale, onClose }: { sale: SaleRow | null; onClose: () => void }) {
  const action = useCashAction();
  const [reason, setReason] = useState("");
  return (
    <Dialog open={sale !== null} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="rounded-2xl text-text-main sm:max-w-md">
        <DialogTitle className="font-display text-headline-md uppercase">Anular venta</DialogTitle>
        <DialogDescription>
          {sale ? `${formatGs(sale.total_gs)}. Se devuelve el stock y el turno vuelve a quedar pendiente de cobro.` : null}
        </DialogDescription>
        <div className="flex flex-col gap-2">
          <Label htmlFor="void-reason" className="text-label-lg">Motivo</Label>
          <Input id="void-reason" autoFocus maxLength={200} value={reason} onChange={(e) => setReason(e.target.value)}
            placeholder="Ej. Cobro duplicado" className="h-12 rounded-xl bg-surface-tint px-4 text-body-md" />
        </div>
        <Button variant="destructive" size="touch-lg" disabled={!sale || reason.trim().length < 3 || action.isPending}
          onClick={() => sale && action.mutate({ fn: "void_sale", args: { _sale: sale.id, _reason: reason } }, {
            onSuccess: () => { toast.success("Venta anulada"); onClose(); },
          })}>
          Anular venta
        </Button>
      </DialogContent>
    </Dialog>
  );
}
