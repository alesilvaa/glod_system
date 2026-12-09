"use client";

import { useMemo, useState, type ReactNode } from "react";
import { Ban, Eye } from "lucide-react";
import { toast } from "sonner";
import { DataTable, type DataColumn } from "@/components/patterns/data-table";
import { DetailSheet } from "@/components/patterns/detail-sheet";
import { RowActions, type RowAction } from "@/components/patterns/row-actions";
import { StatusBadge } from "@/components/patterns/status-badge";
import { ReasonDialog } from "@/components/reason-dialog";
import { Button } from "@/components/ui/button";
import { formatDayTime, formatTime } from "@/lib/dates";
import { formatGs } from "@/lib/money";
import { cn } from "@/lib/utils";
import { METHOD_LABEL, useCashAction } from "@/modules/core/cash/client";
import { changeGiven, saleTitle, type Sale } from "../history";

const qtyName = (i: Sale["items"][number]) => (i.qty > 1 ? `${i.qty}× ${i.name}` : i.name);
const staffOf = (s: Sale) => [...new Set(s.items.map((i) => i.staff).filter(Boolean))].join(", ");
const payOf = (s: Sale) => s.payments.map((p) => METHOD_LABEL[p.method]).join(" + ");
const SOURCE_LABEL: Record<string, string> = { counter: "Fila", qr: "QR", walk_in: "Sin espera", appointment: "Agenda" };
/** Cómo llegó: por la fila (mostrador o QR), atendido sin espera, o venta de productos sin turno. */
const originOf = (s: Sale) => (s.source ? SOURCE_LABEL[s.source] ?? "Fila" : "Productos");

/** Totales de lo que se ve: cobradas, total y por medio de pago (las anuladas no suman). */
function SalesSummary({ sales }: { sales: Sale[] }) {
  const ok = sales.filter((s) => s.status === "completed");
  const byMethod = new Map<string, number>();
  for (const s of ok) for (const p of s.payments) byMethod.set(p.method, (byMethod.get(p.method) ?? 0) + p.amount_gs);
  return (
    <>
      <span>{ok.length} {ok.length === 1 ? "cobrada" : "cobradas"} · <strong className="num">{formatGs(ok.reduce((n, s) => n + s.total_gs, 0))}</strong></span>
      {[...byMethod].map(([m, total]) => (
        <span key={m} className="text-on-blue-muted">{METHOD_LABEL[m as keyof typeof METHOD_LABEL]} <span className="num text-on-app-bg">{formatGs(total)}</span></span>
      ))}
    </>
  );
}
/** Nombre de una venta en menús y lectores de pantalla: "#12 Julio · Gs. 50.000". */
export const saleLabel = (s: Sale) => `${saleTitle(s)} · ${formatGs(s.total_gs)}`;

/**
 * Tabla de ventas (día o caja): tocar una abre el detalle; "⋯" para anular (dueño/encargado,
 * con la caja de esa venta todavía abierta). `compact`: sin columna de barbero (caja de hoy).
 */
export function SalesTable({ sales, total, canVoid, label, toolbar, filtered, onClearFilters, empty, status, onRetry, compact = false }: {
  sales: Sale[];
  /** Cuántas hay sin filtros (para "N de M"). */
  total?: number;
  canVoid: boolean;
  label: string;
  toolbar?: ReactNode;
  filtered?: boolean;
  onClearFilters?: () => void;
  empty: { title: string; description?: string };
  status?: "loading" | "error" | "ready";
  onRetry?: () => void;
  compact?: boolean;
}) {
  const action = useCashAction();
  const [detailId, setDetailId] = useState<string | null>(null);
  const [voiding, setVoiding] = useState<Sale | null>(null);
  // Por id: si la lista se refresca (o la venta se anula), el detalle muestra lo último.
  const detail = sales.find((s) => s.id === detailId) ?? null;
  const canVoidSale = (s: Sale) => canVoid && s.status === "completed" && s.cash_open;

  const actions = (s: Sale): RowAction[] => [
    { label: "Ver detalle", icon: Eye, onSelect: () => setDetailId(s.id) },
    { label: "Anular venta", icon: Ban, destructive: true, hidden: !canVoidSale(s), onSelect: () => setVoiding(s) },
  ];
  const columns = useMemo<DataColumn<Sale>[]>(() => [
    {
      id: "sale", header: "Venta", accessorFn: saleTitle, sortFn: "text",
      cell: ({ row }) => (
        <span className="flex max-w-80 flex-col">
          <span>{saleTitle(row.original)}</span>
          <span className="truncate text-label-sm text-text-muted">{row.original.items.map(qtyName).join(", ")}</span>
        </span>
      ),
    },
    { accessorKey: "created_at", header: "Hora", sortFn: "datetime", cell: ({ getValue }) => <span className="tabular-nums">{formatTime(getValue() as string)}</span>, meta: { className: "w-24" } },
    {
      id: "origin", header: "Origen", accessorFn: originOf,
      cell: ({ row }) => <StatusBadge tone={row.original.source === "walk_in" ? "info" : "neutral"}>{originOf(row.original)}</StatusBadge>,
      meta: { className: "w-32" },
    },
    ...(compact ? [] : [{ id: "staff", header: "Barbero", accessorFn: staffOf, cell: ({ getValue }) => (getValue() as string) || <span className="text-text-muted">—</span> } satisfies DataColumn<Sale>]),
    { id: "pay", header: "Pago", accessorFn: payOf, cell: ({ row }) => (row.original.status === "voided" ? <span className="text-text-muted">Anulada: {row.original.void_reason}</span> : payOf(row.original)) },
    {
      accessorKey: "total_gs", header: "Total",
      cell: ({ row }) => <span className={cn(row.original.status === "voided" && "line-through opacity-60")}>{formatGs(row.original.total_gs)}</span>,
      meta: { align: "right", className: "w-36" },
    },
    {
      id: "status", header: "Estado", accessorFn: (s) => s.status,
      cell: ({ row }) => (row.original.status === "voided" ? <StatusBadge tone="neutral">Anulada</StatusBadge> : <StatusBadge tone="success">Cobrada</StatusBadge>),
      meta: { className: "w-32" },
    },
    {
      id: "actions", header: () => <span className="sr-only">Acciones</span>, enableSorting: false,
      cell: ({ row }) => <RowActions label={saleLabel(row.original)} actions={actions(row.original)} />, meta: { className: "w-16 text-right" },
    },
  // eslint-disable-next-line react-hooks/exhaustive-deps -- las acciones leen estado actual al tocarse
  ], [compact, canVoid]);

  return (
    <>
      <DataTable data={sales} total={total} columns={columns} getRowId={(s) => s.id} label={label} initialSort={[{ id: "created_at", desc: true }]}
        status={status} onRetry={onRetry} toolbar={toolbar} filtered={filtered} onClearFilters={onClearFilters}
        onRowClick={(s) => setDetailId(s.id)} rowLabel={(s) => `Ver ${saleLabel(s)}`}
        rowClassName={(s) => (s.status === "voided" ? "text-text-muted" : undefined)}
        summary={(rows) => <SalesSummary sales={rows} />}
        mobileRow={(s) => (
          <span className="flex items-center gap-3">
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="truncate text-body-md">{saleTitle(s)} · {s.items.map(qtyName).join(", ")}</span>
              <span className="truncate text-label-sm text-text-muted">
                {formatTime(s.created_at)} · {s.status === "voided" ? `Anulada: ${s.void_reason}` : payOf(s)}
              </span>
            </span>
            <span className={cn("num shrink-0 text-headline-sm", s.status === "voided" && "line-through opacity-60")}>{formatGs(s.total_gs)}</span>
          </span>
        )}
        mobileActions={(s) => <RowActions label={saleLabel(s)} actions={actions(s)} />}
        empty={empty} />

      {detail ? (
        <SaleDetailSheet sale={detail} canVoid={canVoid} onClose={() => setDetailId(null)}
          onVoid={() => { setDetailId(null); setVoiding(detail); }} />
      ) : null}
      <ReasonDialog key={voiding?.id ?? "none"} open={voiding !== null} title="Anular venta" placeholder="Cobro duplicado"
        description={voiding ? `${formatGs(voiding.total_gs)}. Se devuelve el stock${voiding.ticket_no !== null ? " y el turno vuelve a quedar pendiente de cobro" : ""}.` : ""}
        pending={action.isPending} onClose={() => setVoiding(null)}
        onConfirm={(reason) => voiding && action.mutate({ fn: "void_sale", args: { _sale: voiding.id, _reason: reason } }, {
          onSuccess: () => { toast.success("Venta anulada"); setVoiding(null); },
        })} />
    </>
  );
}

/** Detalle de una venta: quién cobró, qué hizo cada barbero, cómo pagó y el vuelto. */
function SaleDetailSheet({ sale, canVoid, onClose, onVoid }: { sale: Sale; canVoid: boolean; onClose: () => void; onVoid: () => void }) {
  const voided = sale.status === "voided";
  const change = changeGiven(sale);
  const voidable = canVoid && !voided && sale.cash_open;
  return (
    <DetailSheet open onOpenChange={(o) => !o && onClose()} title={saleTitle(sale)}
      description={`${formatDayTime(sale.created_at)}${sale.charged_by ? ` · Cobró ${sale.charged_by}` : ""}${sale.cash_label ? ` · Caja ${sale.cash_label}` : ""}`}
      actions={voidable ? <Button variant="destructive" size="touch" onClick={onVoid}><Ban /> Anular venta</Button> : null}>
      {voided ? (
        <p className="rounded-xl bg-danger-bg px-4 py-3 text-body-md text-on-danger-bg">
          Anulada{sale.voided_at ? ` el ${formatDayTime(sale.voided_at)}` : ""}{sale.voided_by ? ` por ${sale.voided_by}` : ""}: {sale.void_reason}
        </p>
      ) : null}
      <ul aria-label="Ítems de la venta" className="divide-y divide-border-subtle">
        {sale.items.map((i) => (
          <li key={i.id} className="flex items-center justify-between gap-3 py-3">
            <span className="flex min-w-0 flex-col">
              <span className="text-body-md">{qtyName(i)}</span>
              <span className="text-label-sm text-text-muted">
                {[i.staff, i.qty > 1 ? `${formatGs(i.unit_price_gs)} c/u` : null].filter(Boolean).join(" · ") || "Sin barbero"}
              </span>
            </span>
            <span className="num shrink-0 text-headline-sm">{formatGs(i.total_gs)}</span>
          </li>
        ))}
      </ul>
      <dl className="flex flex-col gap-2 rounded-xl bg-surface-tint p-4 text-body-md">
        {sale.payments.map((p) => (
          <div key={p.id} className="flex justify-between gap-3">
            <dt>{METHOD_LABEL[p.method]}{p.tendered_gs !== null ? <span className="text-text-muted"> (recibido {formatGs(p.tendered_gs)})</span> : null}</dt>
            <dd className="num">{formatGs(p.amount_gs)}</dd>
          </div>
        ))}
        {change > 0 ? <div className="flex justify-between gap-3 text-text-muted"><dt>Vuelto</dt><dd className="num">{formatGs(change)}</dd></div> : null}
        <div className="flex items-center justify-between gap-3 border-t border-border-subtle pt-2">
          <dt className="text-label-lg">Total</dt>
          <dd className={cn("num text-headline-lg text-primary", voided && "line-through")}>{formatGs(sale.total_gs)}</dd>
        </div>
      </dl>
      {canVoid && !voided && !sale.cash_open ? <p className="text-label-sm text-text-muted">La caja de esta venta ya cerró: no se puede anular.</p> : null}
    </DetailSheet>
  );
}
