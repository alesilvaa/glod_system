"use client";

import { useMemo, useState, useTransition } from "react";
import { Eraser, Pencil } from "lucide-react";
import { toast } from "sonner";
import { MoneyInput } from "@/components/money-input";
import { DataTable, type DataColumn } from "@/components/patterns/data-table";
import { FormDialog } from "@/components/patterns/form-dialog";
import { PageHeader } from "@/components/patterns/page-header";
import { RowActions, type RowAction } from "@/components/patterns/row-actions";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { formatGs } from "@/lib/money";
import { saveGoals, type GoalEntry } from "../actions";

type Period = "day" | "week" | "month";
const PERIODS: { key: Period; label: string; short: string }[] = [
  { key: "day", label: "Meta diaria", short: "Día" },
  { key: "week", label: "Meta semanal", short: "Semana" },
  { key: "month", label: "Meta mensual", short: "Mes" },
];

/** Días de trabajo para sugerir la meta semanal y mensual a partir de la diaria. */
const DAYS = { week: 6, month: 26 } as const;

export type GoalRow = { staffId: string | null; name: string; targets: Record<Period, number | null> };
const rowId = (r: GoalRow) => r.staffId ?? "branch";
const hasGoals = (r: GoalRow) => PERIODS.some((p) => r.targets[p.key] !== null);
const entries = (r: GoalRow, targets: Record<Period, number | null>): GoalEntry[] =>
  PERIODS.map((p) => ({ staffId: r.staffId, period: p.key, targetGs: targets[p.key] || null }));

const amount = (v: number | null) => (v === null ? <span className="text-text-muted">Sin meta</span> : formatGs(v));

/** Metas de ingresos de la sucursal y de cada barbero: tabla y ventana para cambiar las de cada fila. */
export function GoalsView({ rows, branchName, canWrite }: { rows: GoalRow[]; branchName: string; canWrite: boolean }) {
  const [pending, start] = useTransition();
  const [editingId, setEditingId] = useState<string | null>(null);
  const editing = editingId ? rows.find((r) => rowId(r) === editingId) ?? null : null;

  const save = (r: GoalRow, targets: Record<Period, number | null>, message: string, after?: () => void) =>
    start(async () => {
      const res = await saveGoals(entries(r, targets));
      if (res.ok) { toast.success(message); after?.(); } else toast.error(res.error ?? "No pudimos guardar.");
    });

  const actions = (r: GoalRow): RowAction[] => [
    { label: "Editar metas", icon: Pencil, disabled: !canWrite, onSelect: () => setEditingId(rowId(r)) },
    {
      label: "Quitar metas", icon: Eraser, destructive: true, hidden: !hasGoals(r), disabled: !canWrite || pending,
      onSelect: () => save(r, { day: null, week: null, month: null }, `Metas de ${r.name} quitadas`),
    },
  ];
  const columns = useMemo<DataColumn<GoalRow>[]>(() => [
    {
      accessorKey: "name", header: "Quién", enableSorting: false,
      cell: ({ row }) => (row.original.staffId ? row.original.name : <strong className="font-semibold">{row.original.name}</strong>),
    },
    ...PERIODS.map((p): DataColumn<GoalRow> => ({
      id: p.key, header: p.label, enableSorting: false, accessorFn: (r) => r.targets[p.key],
      cell: ({ row }) => amount(row.original.targets[p.key]), meta: { align: "right", className: "w-44" },
    })),
    {
      id: "actions", header: () => <span className="sr-only">Acciones</span>, enableSorting: false,
      cell: ({ row }) => <RowActions label={row.original.name} actions={actions(row.original)} />, meta: { className: "w-16 text-right" },
    },
  // eslint-disable-next-line react-hooks/exhaustive-deps -- las acciones leen estado actual al tocarse
  ], [canWrite, pending]);

  return (
    <main className="mx-auto flex w-full max-w-[1200px] flex-1 flex-col gap-6 p-4 lg:p-8">
      <PageHeader title="Metas" description={`Ingresos que querés alcanzar en ${branchName}. El avance se ve en el panel y en el celular de cada barbero.`} />
      <DataTable data={rows} columns={columns} getRowId={rowId} label="Metas"
        onRowClick={canWrite ? (r) => setEditingId(rowId(r)) : undefined} rowLabel={(r) => `Editar metas de ${r.name}`}
        mobileRow={(r) => (
          <>
            <span className={r.staffId ? "text-body-lg" : "text-body-lg font-semibold"}>{r.name}</span>
            <span className="text-label-lg text-text-muted">
              {hasGoals(r)
                ? PERIODS.filter((p) => r.targets[p.key] !== null).map((p) => `${p.short} ${formatGs(r.targets[p.key]!)}`).join(" · ")
                : "Sin metas"}
            </span>
          </>
        )}
        mobileActions={(r) => <RowActions label={r.name} actions={actions(r)} />}
        empty={{ title: "Todavía no hay barberos", description: "Cargá tu equipo en Barberos para ponerles metas." }} />

      {editing ? (
        <GoalDialog row={editing} pending={pending} onClose={() => setEditingId(null)}
          onSave={(targets) => save(editing, targets, "Metas guardadas", () => setEditingId(null))} />
      ) : null}
    </main>
  );
}

function GoalDialog({ row, pending, onClose, onSave }: {
  row: GoalRow;
  pending: boolean;
  onClose: () => void;
  onSave: (targets: Record<Period, number | null>) => void;
}) {
  const [targets, setTargets] = useState(row.targets);
  const dirty = PERIODS.some((p) => (targets[p.key] || null) !== row.targets[p.key]);
  const day = targets.day;
  return (
    <FormDialog open onOpenChange={(o) => !o && onClose()} title={`Metas de ${row.name}`}
      description="Dejá vacío el período en el que no quieras meta."
      submitLabel="Guardar metas" pending={pending} dirty={dirty} canSubmit={dirty} onSubmit={() => onSave(targets)}>
      {PERIODS.map((p) => (
        <div key={p.key} className="flex flex-col gap-2">
          <Label htmlFor={`goal-${p.key}`} className="text-label-lg">{p.label}</Label>
          <MoneyInput id={`goal-${p.key}`} ariaLabel={`${p.label} de ${row.name}`} autoFocus={p.key === "day"}
            value={targets[p.key]} onChange={(v) => setTargets((t) => ({ ...t, [p.key]: v }))} />
          {p.key !== "day" && day && !targets[p.key] ? (
            <Button type="button" variant="ghost" size="touch" className="self-start text-primary"
              onClick={() => setTargets((t) => ({ ...t, [p.key]: day * DAYS[p.key as "week" | "month"] }))}>
              Usar {formatGs(day * DAYS[p.key as "week" | "month"])} ({DAYS[p.key as "week" | "month"]} días de {formatGs(day)})
            </Button>
          ) : null}
        </div>
      ))}
    </FormDialog>
  );
}
