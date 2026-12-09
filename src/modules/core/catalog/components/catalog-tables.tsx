"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { History, PackagePlus, Pencil, Plus, Power, PowerOff, ScanLine } from "lucide-react";
import { toast } from "sonner";
import { DataTable, FilterSelect, type DataColumn } from "@/components/patterns/data-table";
import { PageHeader } from "@/components/patterns/page-header";
import { RowActions, type RowAction } from "@/components/patterns/row-actions";
import { StatusBadge } from "@/components/patterns/status-badge";
import { LockBadge } from "@/components/states/locked";
import { Button } from "@/components/ui/button";
import { formatGs } from "@/lib/money";
import { setCatalogActive } from "../actions";
import type { ProductRow, ServiceRow, StaffRow } from "../types";
import { ProductDialog, ServiceDialog, StaffDialog } from "./catalog-dialogs";
import { StockDialog, StockHistory, type StockKind } from "./stock";
import { Initials } from "./ui-bits";

type Status = "active" | "inactive" | "all";
const STATUS_OPTIONS = (rows: { active: boolean }[]) => [
  { value: "active", label: `Activos (${rows.filter((r) => r.active).length})` },
  { value: "inactive", label: `Inactivos (${rows.filter((r) => !r.active).length})` },
  { value: "all", label: `Todos (${rows.length})` },
];
const byStatus = <T extends { active: boolean }>(rows: T[], s: Status) => rows.filter((r) => s === "all" || r.active === (s === "active"));

const primaryButton = "bg-surface text-primary hover:bg-surface-tint";
const actionsColumn = <T,>(render: (row: T) => React.ReactNode): DataColumn<T & object> => ({
  id: "actions",
  header: () => <span className="sr-only">Acciones</span>,
  enableSorting: false,
  cell: ({ row }) => render(row.original as T),
  meta: { className: "w-16 text-right" },
});
const statusColumn = <T extends { active: boolean }>(): DataColumn<T> => ({
  id: "status",
  header: "Estado",
  accessorFn: (r) => (r.active ? 0 : 1),
  cell: ({ row }) => <StatusBadge tone={row.original.active ? "success" : "neutral"}>{row.original.active ? "Activo" : "Inactivo"}</StatusBadge>,
  meta: { className: "w-32" },
});

/** Activar/desactivar desde el menú "⋯" (con aviso de lo que pasa). */
function useToggleActive(kind: "service" | "product" | "staff", noun: string) {
  const [pending, start] = useTransition();
  const toggle = (id: string, name: string, active: boolean) => start(async () => {
    const res = await setCatalogActive(kind, id, !active);
    if (res.ok) toast.success(`${name}: ${active ? `${noun} desactivado` : `${noun} activado`}`);
    else toast.error(res.error);
  });
  return { pending, toggle };
}

// ---------------------------------------------------------------------------
// Servicios
// ---------------------------------------------------------------------------
export function ServicesTable({ services, showCommission, canWrite }: { services: ServiceRow[]; showCommission: boolean; canWrite: boolean }) {
  const [status, setStatus] = useState<Status>("active");
  const [editing, setEditing] = useState<ServiceRow | "new" | null>(null);
  const { pending, toggle } = useToggleActive("service", "servicio");
  const data = useMemo(() => byStatus(services, status), [services, status]);

  const actions = (s: ServiceRow): RowAction[] => [
    { label: "Editar", icon: Pencil, onSelect: () => setEditing(s) },
    { label: s.active ? "Desactivar" : "Activar", icon: s.active ? PowerOff : Power, destructive: s.active, disabled: pending || !canWrite,
      onSelect: () => toggle(s.id, s.name, s.active) },
  ];
  const columns = useMemo<DataColumn<ServiceRow>[]>(() => [
    { accessorKey: "name", header: "Nombre", sortFn: "text" },
    { accessorKey: "durationMin", header: "Duración", cell: ({ getValue }) => `${getValue()} min`, meta: { align: "right", className: "w-32" } },
    { accessorKey: "priceGs", header: "Precio", cell: ({ getValue }) => formatGs(getValue() as number), meta: { align: "right", className: "w-40" } },
    ...(showCommission ? [{
      accessorKey: "commissionPct", header: "Comisión", sortUndefined: "last",
      cell: ({ getValue }) => (getValue() === null ? <span className="text-text-muted">La del barbero</span> : `${getValue()}%`),
      meta: { align: "right", className: "w-36" },
    } satisfies DataColumn<ServiceRow>] : []),
    statusColumn<ServiceRow>(),
    actionsColumn<ServiceRow>((s) => <RowActions label={s.name} actions={actions(s)} />),
  // eslint-disable-next-line react-hooks/exhaustive-deps -- las acciones leen estado actual al tocarse
  ], [showCommission, pending, canWrite]);

  return (
    <main className="mx-auto flex w-full max-w-[1200px] flex-1 flex-col gap-6 p-4 lg:p-8">
      <PageHeader title="Servicios" description={`${services.filter((s) => s.active).length} activos · aparecen al dar número y al cobrar`}
        actions={<Button size="touch" className={primaryButton} disabled={!canWrite} onClick={() => setEditing("new")}><Plus strokeWidth={1.75} /> Nuevo servicio</Button>} />
      <DataTable data={data} columns={columns} getRowId={(s) => s.id} label="Servicios" initialSort={[{ id: "name", desc: false }]}
        onRowClick={setEditing} rowLabel={(s) => `Editar ${s.name}`}
        search={{ placeholder: "Buscar servicio", text: (s) => s.name }}
        toolbar={<FilterSelect label="Estado" value={status} onChange={(v) => setStatus(v as Status)} options={STATUS_OPTIONS(services)} />}
        filtered={status !== "active"} onClearFilters={() => setStatus("active")}
        mobileRow={(s) => (
          <>
            <span className="flex items-center gap-2 text-body-lg">{s.name}{!s.active ? <StatusBadge tone="neutral">Inactivo</StatusBadge> : null}</span>
            <span className="text-label-lg text-text-muted">{s.durationMin} min · <span className="num">{formatGs(s.priceGs)}</span></span>
          </>
        )}
        mobileActions={(s) => <RowActions label={s.name} actions={actions(s)} />}
        rowClassName={(s) => (s.active ? undefined : "text-text-muted")}
        empty={{ title: "Todavía no cargaste servicios", description: "Agregá tus cortes con su precio y duración.",
          action: <Button size="touch" onClick={() => setEditing("new")}><Plus /> Nuevo servicio</Button> }} />
      {editing ? <ServiceDialog service={editing === "new" ? null : editing} showCommission={showCommission} canWrite={canWrite} onClose={() => setEditing(null)} /> : null}
    </main>
  );
}

// ---------------------------------------------------------------------------
// Productos
// ---------------------------------------------------------------------------
type StockFilter = "all" | "low" | "out";
const isLow = (p: ProductRow) => p.trackStock && p.qty <= p.minStock;

export function ProductsTable({ products, branchId, branchName, showCommission, stockEnabled, isOwner, canWrite }: {
  products: ProductRow[];
  branchId: string;
  branchName: string;
  showCommission: boolean;
  /** Control de stock (plan Pro). */
  stockEnabled: boolean;
  isOwner: boolean;
  canWrite: boolean;
}) {
  // Precios, costos y altas son del dueño; el encargado maneja el stock.
  const canEdit = isOwner && canWrite;
  const [status, setStatus] = useState<Status>("active");
  const [stock, setStock] = useState<StockFilter>("all");
  const [editing, setEditing] = useState<ProductRow | "new" | null>(null);
  const [moving, setMoving] = useState<{ id: string; kind: StockKind } | null>(null);
  const [historyId, setHistoryId] = useState<string | null>(null);
  const { pending, toggle } = useToggleActive("product", "producto");
  // Por id: después de mover stock, el diálogo y el historial muestran el número nuevo.
  const find = (id: string | undefined) => products.find((p) => p.id === id) ?? null;
  const data = useMemo(() => byStatus(products, status).filter((p) =>
    stock === "all" || (stock === "low" ? isLow(p) : p.trackStock && p.qty <= 0)), [products, status, stock]);
  const lowCount = products.filter((p) => p.active && isLow(p)).length;

  const actions = (p: ProductRow): RowAction[] => [
    { label: "Editar", icon: Pencil, hidden: !isOwner, onSelect: () => setEditing(p) },
    { label: "Ingresar mercadería", icon: PackagePlus, hidden: !stockEnabled || !p.trackStock, disabled: !canWrite, onSelect: () => setMoving({ id: p.id, kind: "purchase" }) },
    { label: "Corregir stock", icon: ScanLine, hidden: !stockEnabled || !p.trackStock, disabled: !canWrite, onSelect: () => setMoving({ id: p.id, kind: "adjust" }) },
    { label: "Ver movimientos", icon: History, hidden: !stockEnabled || !p.trackStock, onSelect: () => setHistoryId(p.id) },
    { label: p.active ? "Desactivar" : "Activar", icon: p.active ? PowerOff : Power, destructive: p.active, disabled: pending || !canWrite, hidden: !isOwner,
      onSelect: () => toggle(p.id, p.name, p.active) },
  ];
  const columns = useMemo<DataColumn<ProductRow>[]>(() => [
    { accessorKey: "name", header: "Nombre", sortFn: "text" },
    // El stock va primero: es lo que se mira todos los días.
    ...(stockEnabled ? [{
      id: "qty", header: `Stock`, accessorFn: (p) => (p.trackStock ? p.qty : null), sortUndefined: "last",
      cell: ({ row }) => {
        const p = row.original;
        if (!p.trackStock) return <span className="text-text-muted">No controla</span>;
        return (
          <span className="inline-flex items-center gap-2">
            {isLow(p) ? <StatusBadge tone="danger">{p.qty <= 0 ? "Sin stock" : "Poco"}</StatusBadge> : null}
            <span className="num">{p.qty}</span>
          </span>
        );
      },
      meta: { align: "right", className: "w-40" },
    } satisfies DataColumn<ProductRow>] : []),
    { accessorKey: "priceGs", header: "Precio", cell: ({ getValue }) => formatGs(getValue() as number), meta: { align: "right", className: "w-36" } },
    ...(isOwner ? [
      { accessorKey: "costGs", header: "Costo", cell: ({ getValue }) => (getValue() ? formatGs(getValue() as number) : <span className="text-text-muted">—</span>), meta: { align: "right", className: "w-36" } },
      {
        id: "margin", header: "Margen", accessorFn: (p) => (p.costGs && p.priceGs ? Math.round(((p.priceGs - p.costGs) / p.priceGs) * 100) : null),
        sortUndefined: "last", cell: ({ getValue }) => (getValue() === null ? <span className="text-text-muted">—</span> : `${getValue()}%`),
        meta: { align: "right", className: "w-28" },
      },
    ] satisfies DataColumn<ProductRow>[] : []),
    ...(showCommission && isOwner ? [{
      accessorKey: "commissionPct", header: "Comisión", sortUndefined: "last",
      cell: ({ getValue }) => (getValue() === null ? <span className="text-text-muted">La del barbero</span> : `${getValue()}%`),
      meta: { align: "right", className: "w-36" },
    } satisfies DataColumn<ProductRow>] : []),
    statusColumn<ProductRow>(),
    actionsColumn<ProductRow>((p) => <RowActions label={p.name} actions={actions(p)} />),
  // eslint-disable-next-line react-hooks/exhaustive-deps -- las acciones leen estado actual al tocarse
  ], [showCommission, stockEnabled, pending, canWrite, isOwner]);

  const movingProduct = find(moving?.id);
  const historyProduct = find(historyId ?? undefined);

  return (
    <main className="mx-auto flex w-full max-w-[1200px] flex-1 flex-col gap-6 p-4 lg:p-8">
      <PageHeader title={isOwner ? "Productos" : "Stock"}
        description={stockEnabled ? `Stock de ${branchName}${lowCount ? ` · ${lowCount} con poco stock` : ""}` : "Lo que vendés en el local"}
        actions={isOwner ? <Button size="touch" className={primaryButton} disabled={!canEdit} onClick={() => setEditing("new")}><Plus strokeWidth={1.75} /> Nuevo producto</Button> : undefined} />
      {!stockEnabled ? (
        <p className="flex flex-wrap items-center gap-2 rounded-xl bg-app-bg-elevated px-4 py-3 text-label-lg text-on-app-bg">
          Control de stock y alertas <LockBadge />
          {isOwner ? <Link href="/panel/plan" className="underline underline-offset-4">Ver planes</Link> : null}
        </p>
      ) : null}
      <DataTable data={data} columns={columns} getRowId={(p) => p.id} label="Productos" initialSort={[{ id: "name", desc: false }]}
        onRowClick={isOwner ? setEditing : (p) => stockEnabled && p.trackStock && setHistoryId(p.id)}
        rowLabel={(p) => (isOwner ? `Editar ${p.name}` : `Ver movimientos de ${p.name}`)}
        search={{ placeholder: "Buscar producto", text: (p) => p.name }}
        toolbar={(
          <>
            <FilterSelect label="Estado" value={status} onChange={(v) => setStatus(v as Status)} options={STATUS_OPTIONS(products)} />
            {stockEnabled ? (
              <FilterSelect label="Stock" value={stock} onChange={(v) => setStock(v as StockFilter)}
                options={[{ value: "all", label: "Todo el stock" }, { value: "low", label: "Poco stock" }, { value: "out", label: "Sin stock" }]} />
            ) : null}
          </>
        )}
        filtered={status !== "active" || stock !== "all"} onClearFilters={() => { setStatus("active"); setStock("all"); }}
        mobileRow={(p) => (
          <>
            <span className="flex flex-wrap items-center gap-2 text-body-lg">{p.name}
              {!p.active ? <StatusBadge tone="neutral">Inactivo</StatusBadge> : null}
              {stockEnabled && isLow(p) ? <StatusBadge tone="danger">{p.qty <= 0 ? "Sin stock" : "Poco stock"}</StatusBadge> : null}
            </span>
            <span className="text-label-lg text-text-muted">
              <span className="num">{formatGs(p.priceGs)}</span>{stockEnabled && p.trackStock ? ` · ${p.qty} en stock` : ""}
            </span>
          </>
        )}
        mobileActions={(p) => <RowActions label={p.name} actions={actions(p)} />}
        rowClassName={(p) => (p.active ? undefined : "text-text-muted")}
        empty={{ title: "Todavía no cargaste productos", description: "Agregá lo que vendés en el local (pomadas, aceites…).",
          action: <Button size="touch" onClick={() => setEditing("new")}><Plus /> Nuevo producto</Button> }} />
      {editing ? (
        <ProductDialog product={editing === "new" ? null : editing} showCommission={showCommission} stockEnabled={stockEnabled}
          canWrite={canWrite} onClose={() => setEditing(null)} />
      ) : null}
      {moving && movingProduct ? (
        <StockDialog key={`${moving.id}-${moving.kind}`} product={movingProduct} kind={moving.kind} branchName={branchName} onClose={() => setMoving(null)} />
      ) : null}
      {historyProduct ? (
        <StockHistory product={historyProduct} branchId={branchId} branchName={branchName} onClose={() => setHistoryId(null)}
          onMove={(kind) => { setHistoryId(null); setMoving({ id: historyProduct.id, kind }); }} />
      ) : null}
    </main>
  );
}

// ---------------------------------------------------------------------------
// Equipo
// ---------------------------------------------------------------------------
export function StaffTable({ staff, orgId, branch, branches, showCommission, canWrite, maxStaff }: {
  staff: StaffRow[];
  orgId: string;
  branch: { id: string; name: string };
  branches: { id: string; name: string }[];
  showCommission: boolean;
  canWrite: boolean;
  /** Infinity = sin tope. */
  maxStaff: number;
}) {
  const [status, setStatus] = useState<Status>("active");
  const [branchFilter, setBranchFilter] = useState("");
  const [editing, setEditing] = useState<StaffRow | "new" | null>(null);
  const { pending, toggle } = useToggleActive("staff", "barbero");
  const active = staff.filter((s) => s.active).length;
  const multiBranch = branches.length > 1;
  const data = useMemo(() => byStatus(staff, status).filter((s) => !branchFilter || s.branchId === branchFilter), [staff, status, branchFilter]);

  const add = () => {
    if (active >= maxStaff) return void toast.error(`Tu plan permite hasta ${maxStaff} barberos activos. Desactivá uno o mejorá tu plan.`);
    setEditing("new");
  };
  const actions = (s: StaffRow): RowAction[] => [
    { label: "Editar", icon: Pencil, onSelect: () => setEditing(s) },
    { label: s.active ? "Desactivar" : "Activar", icon: s.active ? PowerOff : Power, destructive: s.active, disabled: pending || !canWrite,
      onSelect: () => toggle(s.id, s.displayName, s.active) },
  ];
  const columns = useMemo<DataColumn<StaffRow>[]>(() => [
    {
      accessorKey: "displayName", header: "Barbero", sortFn: "text",
      cell: ({ row }) => (
        <span className="inline-flex items-center gap-3">
          <Initials name={row.original.displayName} url={row.original.photoUrl} size={36} />
          {row.original.displayName}
        </span>
      ),
    },
    { accessorKey: "chairLabel", header: "Sillón", sortUndefined: "last", cell: ({ getValue }) => (getValue() as string | null) ?? <span className="text-text-muted">—</span>, meta: { className: "w-32" } },
    ...(multiBranch ? [{ accessorKey: "branchName", header: "Sucursal", meta: { className: "w-44" } } satisfies DataColumn<StaffRow>] : []),
    {
      id: "login", header: "Acceso", accessorFn: (s) => (s.hasLogin ? 0 : 1),
      cell: ({ row }) => (row.original.hasLogin ? "Entra desde su celular" : <span className="text-text-muted" title="Lo opera el mostrador">Sin acceso (lo opera el mostrador)</span>),
      meta: { className: "w-40" },
    },
    ...(showCommission ? [{ accessorKey: "commissionPct", header: "Comisión", cell: ({ getValue }) => `${getValue()}%`, meta: { align: "right", className: "w-28" } } satisfies DataColumn<StaffRow>] : []),
    statusColumn<StaffRow>(),
    actionsColumn<StaffRow>((s) => <RowActions label={s.displayName} actions={actions(s)} />),
  // eslint-disable-next-line react-hooks/exhaustive-deps -- las acciones leen estado actual al tocarse
  ], [showCommission, multiBranch, pending, canWrite]);

  return (
    <main className="mx-auto flex w-full max-w-[1200px] flex-1 flex-col gap-6 p-4 lg:p-8">
      <PageHeader title="Equipo"
        description={Number.isFinite(maxStaff) ? `${active} de ${maxStaff} barberos activos en tu plan` : `${active} barberos activos`}
        actions={<Button size="touch" className={primaryButton} disabled={!canWrite} onClick={add}><Plus strokeWidth={1.75} /> Nuevo barbero</Button>} />
      <DataTable data={data} columns={columns} getRowId={(s) => s.id} label="Equipo" initialSort={[{ id: "displayName", desc: false }]}
        onRowClick={setEditing} rowLabel={(s) => `Editar ${s.displayName}`}
        search={{ placeholder: "Buscar barbero", text: (s) => `${s.displayName} ${s.chairLabel ?? ""}` }}
        toolbar={(
          <>
            <FilterSelect label="Estado" value={status} onChange={(v) => setStatus(v as Status)} options={STATUS_OPTIONS(staff)} />
            {multiBranch ? (
              <FilterSelect label="Sucursal" value={branchFilter} onChange={setBranchFilter}
                options={[{ value: "", label: "Todas las sucursales" }, ...branches.map((b) => ({ value: b.id, label: b.name }))]} />
            ) : null}
          </>
        )}
        filtered={status !== "active" || branchFilter !== ""} onClearFilters={() => { setStatus("active"); setBranchFilter(""); }}
        mobileRow={(s) => (
          <span className="flex items-center gap-3">
            <Initials name={s.displayName} url={s.photoUrl} size={40} />
            <span className="flex min-w-0 flex-col">
              <span className="flex items-center gap-2 text-body-lg">{s.displayName}{!s.active ? <StatusBadge tone="neutral">Inactivo</StatusBadge> : null}</span>
              <span className="truncate text-label-lg text-text-muted">{[s.chairLabel, multiBranch ? s.branchName : null, s.hasLogin ? "Entra desde su celular" : null].filter(Boolean).join(" · ")}</span>
            </span>
          </span>
        )}
        mobileActions={(s) => <RowActions label={s.displayName} actions={actions(s)} />}
        rowClassName={(s) => (s.active ? undefined : "text-text-muted")}
        empty={{ title: "Todavía no cargaste barberos", description: "Agregá al menos uno para empezar a atender la fila.",
          action: <Button size="touch" onClick={add}><Plus /> Nuevo barbero</Button> }} />
      {editing ? (
        <StaffDialog member={editing === "new" ? null : editing} orgId={orgId} branches={branches} defaultBranchId={branch.id}
          showCommission={showCommission} canWrite={canWrite} onClose={() => setEditing(null)} />
      ) : null}
    </main>
  );
}
