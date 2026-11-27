"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { MoneyInput } from "@/components/money-input";
import { Button } from "@/components/ui/button";
import { saveGoals, type GoalEntry } from "../actions";

type Period = "day" | "week" | "month";
const PERIODS: { key: Period; label: string }[] = [
  { key: "day", label: "Meta diaria" },
  { key: "week", label: "Meta semanal" },
  { key: "month", label: "Meta mensual" },
];

type Row = { staffId: string | null; name: string; targets: Record<Period, number | null> };

/** Metas de ingresos de la sucursal y de cada barbero. */
export function GoalsForm({ rows: initial, branchName, canWrite }: { rows: Row[]; branchName: string; canWrite: boolean }) {
  const [rows, setRows] = useState(initial);
  const [pending, start] = useTransition();

  const set = (i: number, p: Period, v: number | null) =>
    setRows((rs) => rs.map((r, j) => (j === i ? { ...r, targets: { ...r.targets, [p]: v } } : r)));

  function save() {
    const entries: GoalEntry[] = rows.flatMap((r) => PERIODS.map((p) => ({ staffId: r.staffId, period: p.key, targetGs: r.targets[p.key] || null })));
    start(async () => {
      const res = await saveGoals(entries);
      if (res.ok) toast.success("Metas guardadas");
      else toast.error(res.error ?? "No pudimos guardar.");
    });
  }

  return (
    <main className="mx-auto flex w-full max-w-[1200px] flex-1 flex-col gap-6 p-4 pb-24 lg:p-8">
      <header>
        <h1 className="font-display text-headline-lg uppercase">Metas</h1>
        <p className="text-body-md text-on-blue-muted">Ingresos que querés alcanzar en {branchName}. Dejá vacío para no tener meta.</p>
      </header>
      <section className="overflow-x-auto rounded-2xl bg-surface p-2 text-text-main sm:p-4">
        <table className="w-full min-w-[640px] border-separate border-spacing-y-2">
          <thead>
            <tr className="text-left text-label-lg text-text-muted">
              <th className="px-3 font-medium">Quién</th>
              {PERIODS.map((p) => <th key={p.key} className="px-3 font-medium">{p.label}</th>)}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={r.staffId ?? "branch"}>
                <th scope="row" className="px-3 text-left text-body-lg font-normal">
                  {r.staffId ? r.name : <strong>{r.name}</strong>}
                </th>
                {PERIODS.map((p) => (
                  <td key={p.key} className="px-2">
                    <MoneyInput id={`goal-${r.staffId ?? "branch"}-${p.key}`} ariaLabel={`${p.label} de ${r.name}`}
                      value={r.targets[p.key]} onChange={(v) => set(i, p.key, v)} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <div className="fixed inset-x-0 bottom-16 z-30 bg-app-bg/95 p-4 lg:static lg:bg-transparent lg:p-0">
        <Button size="touch-lg" className="w-full lg:w-auto" disabled={pending || !canWrite} onClick={save}>Guardar metas</Button>
      </div>
    </main>
  );
}
