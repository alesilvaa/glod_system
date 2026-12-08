"use client";

import { useMemo, useState, type ReactNode } from "react";
import {
  createSortedRowModel,
  rowSortingFeature,
  sortFn_alphanumeric,
  sortFn_basic,
  sortFn_datetime,
  sortFn_text,
  tableFeatures,
  useTable,
  type ColumnDef,
  type RowData,
  type SortingState,
} from "@tanstack/react-table";
import { ArrowDown, ArrowUp, ArrowUpDown, Search } from "lucide-react";
import { EmptyState, ErrorState, LoadingState } from "@/components/states/states";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** Funciones de la tabla: solo orden (la búsqueda la hacemos antes, sin acentos). */
export const dataTableFeatures = tableFeatures({
  rowSortingFeature,
  sortedRowModel: createSortedRowModel(),
  sortFns: { alphanumeric: sortFn_alphanumeric, text: sortFn_text, datetime: sortFn_datetime, basic: sortFn_basic },
});

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- cada columna tiene su propio tipo de valor
export type DataColumn<T extends RowData> = ColumnDef<typeof dataTableFeatures, T, any> & {
  meta?: { align?: "right"; className?: string };
};

/** "Andrés" encuentra "andres" y "ANDRES". */
export function normalizeSearch(text: string): string {
  return text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
}

export type DataTableProps<T extends RowData> = {
  data: T[];
  /** Cuántos hay sin los filtros de afuera (para "N de M"). Por defecto, data.length. */
  total?: number;
  columns: DataColumn<T>[];
  getRowId: (row: T) => string;
  /** Nombre accesible de la tabla y de la lista en celular. */
  label: string;
  /** Qué abre tocar una fila (normalmente, la ventana de edición o el panel con el detalle). */
  onRowClick?: (row: T) => void;
  /** Nombre del botón que abre la fila (para lectores de pantalla). */
  rowLabel?: (row: T) => string;
  /** Cómo se ve cada fila en celular (la tabla se apila). */
  mobileRow: (row: T) => ReactNode;
  /** Acciones de la fila en celular (p. ej. el menú "⋯"). */
  mobileActions?: (row: T) => ReactNode;
  search?: { placeholder: string; text: (row: T) => string };
  /** Filtros extra al lado de la búsqueda. */
  toolbar?: ReactNode;
  /** true cuando los filtros de `toolbar` están achicando la lista (para el contador y "Limpiar"). */
  filtered?: boolean;
  onClearFilters?: () => void;
  initialSort?: SortingState;
  empty: { title: string; description?: string; action?: ReactNode };
  status?: "loading" | "error" | "ready";
  onRetry?: () => void;
  rowClassName?: (row: T) => string | undefined;
  pageSize?: number;
  /** Totales de lo que se ve (con búsqueda y filtros aplicados), debajo de la tabla. */
  summary?: (rows: T[]) => ReactNode;
};

const IGNORE = "button, a, input, select, textarea, label, [role='menuitem'], [data-row-ignore]";

/**
 * Listado estándar de Glød: búsqueda, filtros, orden por columna, fila que se abre al tocarla y
 * menú "⋯". En pantallas chicas cada fila se apila (mobileRow). Ver docs/design-system.md.
 */
export function DataTable<T extends RowData>({
  data, total, columns, getRowId, label, onRowClick, rowLabel, mobileRow, mobileActions, search, toolbar,
  filtered = false, onClearFilters, initialSort = [], empty, status = "ready", onRetry, rowClassName, pageSize = 50, summary,
}: DataTableProps<T>) {
  const [query, setQuery] = useState("");
  const [sorting, setSorting] = useState<SortingState>(initialSort);
  const [limit, setLimit] = useState(pageSize);
  const q = normalizeSearch(query);
  const rows = useMemo(
    () => (q && search ? data.filter((r) => normalizeSearch(search.text(r)).includes(q)) : data),
    [data, q, search],
  );
  const table = useTable({
    features: dataTableFeatures,
    columns,
    data: rows,
    getRowId: (r) => getRowId(r),
    state: { sorting },
    onSortingChange: setSorting,
  });
  const sorted = table.getRowModel().rows;
  const shown = sorted.slice(0, limit);
  const narrowed = Boolean(q) || filtered;
  const clear = () => { setQuery(""); onClearFilters?.(); };

  const toolbarRow = (search || toolbar) ? (
    <div className="flex flex-wrap items-center gap-2">
      {search ? (
        <label className="relative min-w-0 flex-1 basis-full sm:basis-60">
          <span className="sr-only">{search.placeholder}</span>
          <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-text-muted" />
          <input type="search" value={query} placeholder={search.placeholder} onChange={(e) => { setQuery(e.target.value); setLimit(pageSize); }}
            className="h-12 w-full rounded-xl bg-surface pr-4 pl-10 text-body-md text-text-main placeholder:text-text-muted" />
        </label>
      ) : null}
      {toolbar}
      {narrowed ? (
        <span className="flex items-center gap-1 text-label-lg text-on-blue-muted">
          <span role="status">{sorted.length} de {total ?? data.length}</span>
          <Button variant="ghost" size="touch" className="text-on-app-bg hover:bg-app-bg-elevated hover:text-on-app-bg" onClick={clear}>Limpiar</Button>
        </span>
      ) : null}
    </div>
  ) : null;

  let body: ReactNode;
  if (status === "loading") body = <LoadingState rows={3} />;
  else if (status === "error") body = <ErrorState onRetry={onRetry} />;
  else if (data.length === 0) body = <EmptyState title={empty.title} description={empty.description} action={empty.action} />;
  else if (sorted.length === 0) body = <EmptyState title="Nada coincide con la búsqueda" description="Probá con otra palabra o limpiá los filtros." action={<Button size="touch" variant="secondary" onClick={clear}>Limpiar</Button>} />;
  else {
    const open = (r: T) => onRowClick?.(r);
    body = (
      <>
        {/* Tablet y computadora: tabla con columnas */}
        {/* overflow-clip (no hidden): recorta las esquinas sin romper el encabezado fijo */}
        <div className="hidden overflow-clip rounded-2xl bg-surface text-text-main md:block">
          <table aria-label={label} className="w-full border-collapse text-body-md">
            <thead className="sticky top-0 z-10 border-b border-border-subtle bg-surface-tint text-left shadow-[0_1px_0_var(--color-border-subtle)]">
              {table.getHeaderGroups().map((group) => (
                <tr key={group.id}>
                  {group.headers.map((header) => {
                    const meta = (header.column.columnDef as DataColumn<T>).meta;
                    const dir = header.column.getIsSorted();
                    const canSort = header.column.getCanSort();
                    return (
                      <th key={header.id} scope="col"
                        aria-sort={dir === "asc" ? "ascending" : dir === "desc" ? "descending" : canSort ? "none" : undefined}
                        className={cn("h-11 px-4 text-label-lg font-medium text-text-muted", meta?.align === "right" && "text-right", meta?.className)}>
                        {header.isPlaceholder ? null : canSort ? (
                          <button type="button" onClick={header.column.getToggleSortingHandler()}
                            className={cn("inline-flex h-11 items-center gap-1 hover:text-text-main", meta?.align === "right" && "flex-row-reverse")}>
                            <table.FlexRender header={header} />
                            {dir === "asc" ? <ArrowUp className="size-3.5" /> : dir === "desc" ? <ArrowDown className="size-3.5" /> : <ArrowUpDown className="size-3.5 opacity-40" />}
                          </button>
                        ) : <table.FlexRender header={header} />}
                      </th>
                    );
                  })}
                </tr>
              ))}
            </thead>
            <tbody className="divide-y divide-border-subtle">
              {shown.map((row) => (
                <tr key={row.id}
                  onClick={onRowClick ? (e) => { if (!(e.target as HTMLElement).closest(IGNORE)) open(row.original); } : undefined}
                  className={cn(onRowClick && "cursor-pointer hover:bg-surface-tint", rowClassName?.(row.original))}>
                  {row.getAllCells().map((cell, i) => {
                    const meta = (cell.column.columnDef as DataColumn<T>).meta;
                    return (
                      <td key={cell.id} className={cn("h-14 px-4 py-2", meta?.align === "right" && "num text-right", meta?.className)}>
                        {i === 0 && onRowClick ? (
                          <button type="button" onClick={() => open(row.original)} aria-label={rowLabel?.(row.original)}
                            className="text-left underline-offset-4 hover:underline focus-visible:underline">
                            <table.FlexRender cell={cell} />
                          </button>
                        ) : <table.FlexRender cell={cell} />}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Celular: filas apiladas */}
        <ul aria-label={label} className="flex flex-col divide-y divide-border-subtle overflow-hidden rounded-2xl bg-surface text-text-main md:hidden">
          {shown.map((row) => (
            <li key={row.id} className={cn("flex items-center gap-1 pr-1", rowClassName?.(row.original))}>
              {onRowClick ? (
                <button type="button" onClick={() => open(row.original)} aria-label={rowLabel?.(row.original)}
                  className="flex min-h-16 min-w-0 flex-1 flex-col justify-center gap-0.5 py-3 pl-4 text-left active:bg-surface-tint">
                  {mobileRow(row.original)}
                </button>
              ) : (
                <div className="flex min-h-16 min-w-0 flex-1 flex-col justify-center gap-0.5 py-3 pl-4">{mobileRow(row.original)}</div>
              )}
              {mobileActions?.(row.original)}
            </li>
          ))}
        </ul>

        {summary ? (
          <div role="status" aria-label={`Totales de ${label}`}
            className="flex flex-wrap items-center gap-x-5 gap-y-1 rounded-2xl bg-app-bg-elevated px-4 py-3 text-label-lg text-on-app-bg">
            {summary(sorted.map((r) => r.original))}
          </div>
        ) : null}
        {sorted.length > shown.length ? (
          <Button variant="secondary" size="touch" className="self-center" onClick={() => setLimit((n) => n + pageSize)}>
            Mostrar {Math.min(pageSize, sorted.length - shown.length)} más
          </Button>
        ) : null}
      </>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {toolbarRow}
      {body}
    </div>
  );
}

/** Desplegable de filtro con el mismo estilo que la búsqueda. */
export function FilterSelect({ label, value, onChange, options }: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: { value: string; label: string }[];
}) {
  return (
    <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)}
      className="h-12 min-w-0 flex-1 rounded-xl bg-surface px-3 text-body-md text-text-main sm:flex-none">
      {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
    </select>
  );
}
