"use client";

import { useState } from "react";
import { Ban } from "lucide-react";
import { toast } from "sonner";
import { ReasonDialog } from "@/components/reason-dialog";
import { Button } from "@/components/ui/button";
import { formatTime } from "@/lib/dates";
import { formatGs } from "@/lib/money";
import { cn } from "@/lib/utils";
import { useCashAction, type CashMovement } from "../client";

export const KIND_LABEL = { expense: "Egreso", withdrawal: "Retiro", deposit: "Ingreso" } as const;

/** Egresos, retiros e ingresos de una caja. Los anulados quedan tachados, con su motivo. */
export function MovementList({ movements, canVoid }: { movements: CashMovement[]; canVoid: boolean }) {
  const action = useCashAction();
  const [voiding, setVoiding] = useState<CashMovement | null>(null);
  if (movements.length === 0) return null;
  const title = voiding ? `Anular ${KIND_LABEL[voiding.kind].toLowerCase()}` : "Anular";

  return (
    <>
      <ul className="flex flex-col gap-2" aria-label="Movimientos de caja">
        {movements.map((m) => {
          const voided = m.voided_at !== null;
          const amount = `${m.kind === "deposit" ? "" : "-"}${formatGs(m.amount_gs)}`;
          return (
            <li key={m.id} className="flex items-center gap-2 rounded-xl bg-neutral-bg py-2 pr-2 pl-4">
              <span className={cn("flex min-w-0 flex-1 flex-col", voided && "opacity-60")}>
                <span className={cn("break-words", voided && "line-through")}>{KIND_LABEL[m.kind]} · {m.note}</span>
                {m.items.length > 0 ? (
                  <span className="text-label-sm text-text-muted">Mercadería: {m.items.map((i) => `${i.qty}× ${i.name}`).join(", ")}</span>
                ) : null}
                <span className="text-label-sm text-text-muted">
                  {voided ? `Anulado${m.voided_by ? ` por ${m.voided_by}` : ""}: ${m.void_reason}` : `${formatTime(m.created_at)}${m.created_by ? ` · ${m.created_by}` : ""}`}
                </span>
              </span>
              <span className={cn("num shrink-0 text-headline-sm", voided ? "line-through opacity-60" : m.kind === "deposit" ? "text-success" : "text-danger")}>{amount}</span>
              {canVoid && !voided ? (
                <Button variant="ghost" size="icon-touch" aria-label={`Anular ${KIND_LABEL[m.kind].toLowerCase()} de ${formatGs(m.amount_gs)}`} onClick={() => setVoiding(m)}>
                  <Ban strokeWidth={1.75} />
                </Button>
              ) : <span className="w-1" />}
            </li>
          );
        })}
      </ul>
      <ReasonDialog key={voiding?.id ?? "none"} open={voiding !== null} title={title} placeholder="Ej. Monto mal cargado"
        description={voiding ? `${voiding.note} · ${formatGs(voiding.amount_gs)}. Deja de contar en la caja, pero queda en el registro.` : ""}
        pending={action.isPending} onClose={() => setVoiding(null)}
        onConfirm={(reason) => voiding && action.mutate({ fn: "void_cash_movement", args: { _movement: voiding.id, _reason: reason } }, {
          onSuccess: () => { toast.success("Movimiento anulado"); setVoiding(null); },
        })} />
    </>
  );
}
