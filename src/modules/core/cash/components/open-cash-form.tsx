"use client";

import { useState } from "react";
import Link from "next/link";
import { LockOpen } from "lucide-react";
import { MoneyInput } from "@/components/money-input";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatGs } from "@/lib/money";
import { cn } from "@/lib/utils";
import { useCashAction } from "../client";

const QUICK = [100_000, 200_000, 300_000];

/** Abrir caja (1.7). */
export function OpenCashForm({ branchId, branchName }: { branchId: string; branchName: string }) {
  const action = useCashAction();
  const [amount, setAmount] = useState<number | null>(200_000);
  const [label, setLabel] = useState("");

  return (
    <main className="flex flex-1 items-center justify-center p-4">
      <form
        className="flex w-full max-w-xl flex-col gap-6 rounded-2xl bg-surface p-6 text-text-main sm:p-8"
        onSubmit={(e) => {
          e.preventDefault();
          if (amount === null) return;
          action.mutate({ fn: "open_cash", args: { _branch: branchId, _opening_gs: amount, _label: label || undefined } });
        }}
      >
        <div className="border-b border-border-subtle pb-5">
          <p className="text-label-sm uppercase tracking-wider text-primary">Inicio de jornada · {branchName}</p>
          <h1 className="mt-1 font-display text-headline-lg uppercase">Abrir caja</h1>
          <p className="mt-1 text-body-md text-text-muted">Ingresá el efectivo inicial para habilitar los cobros de hoy.</p>
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="cash-label" className="text-label-lg">Turno (opcional)</Label>
          <Input id="cash-label" maxLength={40} placeholder="Ej. Turno mañana" value={label} onChange={(e) => setLabel(e.target.value)}
            className="h-12 rounded-xl bg-surface-tint px-4 text-body-md" />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="cash-opening" className="text-label-lg">Monto inicial en efectivo</Label>
          <MoneyInput id="cash-opening" value={amount} onChange={setAmount} className="h-14 font-display text-headline-lg text-primary" />
          <div className="flex flex-wrap gap-2">
            {QUICK.map((q) => (
              <button key={q} type="button" onClick={() => setAmount(q)} aria-pressed={amount === q}
                className={cn("h-12 rounded-xl border px-4 text-label-lg",
                  amount === q ? "border-primary bg-primary text-primary-foreground" : "border-border-subtle bg-surface-tint")}>
                {formatGs(q).replace("Gs. ", "")}
              </button>
            ))}
          </div>
        </div>
        <Button type="submit" size="touch-lg" disabled={action.isPending || amount === null}>
          <LockOpen strokeWidth={1.75} /> Abrir caja
        </Button>
        <Link href="/mostrador/historial/cierres" className="flex h-12 items-center justify-center text-label-lg text-primary underline-offset-4 hover:underline">
          Ver cierres anteriores
        </Link>
      </form>
    </main>
  );
}
