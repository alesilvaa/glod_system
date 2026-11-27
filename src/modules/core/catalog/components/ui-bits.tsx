"use client";

import { useSyncExternalStore, type ReactNode } from "react";
import { X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { formatGs, parseGs } from "@/lib/money";
import { cn } from "@/lib/utils";

const DESKTOP = "(min-width: 1024px)";

/** true en escritorio (≥ 1024 px). En el servidor asume escritorio. */
export function useIsDesktop() {
  return useSyncExternalStore(
    (cb) => {
      const mq = window.matchMedia(DESKTOP);
      mq.addEventListener("change", cb);
      return () => mq.removeEventListener("change", cb);
    },
    () => window.matchMedia(DESKTOP).matches,
    () => true,
  );
}

/** Editor: panel al costado en escritorio, hoja desde abajo en celular (docs/architecture.md §9). */
export function EditorPanel({
  open,
  title,
  aside,
  onClose,
  emptyHint,
  children,
}: {
  open: boolean;
  title: string;
  aside?: ReactNode;
  onClose: () => void;
  emptyHint: string;
  children: ReactNode;
}) {
  const desktop = useIsDesktop();

  if (!desktop) {
    return (
      <Sheet open={open} onOpenChange={(o) => !o && onClose()}>
        <SheetContent side="bottom" className="max-h-[92dvh] overflow-y-auto rounded-t-2xl bg-surface p-5 text-text-main">
          <SheetHeader className="p-0">
            <SheetTitle className="font-display text-headline-md uppercase">{title}</SheetTitle>
          </SheetHeader>
          {children}
        </SheetContent>
      </Sheet>
    );
  }

  if (!open) {
    return (
      <section className="flex min-h-48 items-center justify-center rounded-2xl border border-dashed border-app-border p-6 text-center text-body-md text-on-blue-muted">
        {emptyHint}
      </section>
    );
  }

  return (
    <section aria-label={title} className="sticky top-6 rounded-2xl bg-surface p-6 text-text-main">
      <header className="mb-5 flex items-center justify-between gap-3 border-b border-border-subtle pb-4">
        <h2 className="font-display text-headline-md uppercase">{title}</h2>
        <div className="flex items-center gap-2">
          {aside}
          <button type="button" onClick={onClose} aria-label="Cerrar editor"
            className="flex size-10 items-center justify-center rounded-lg text-text-muted hover:bg-surface-tint">
            <X className="size-5" />
          </button>
        </div>
      </header>
      {children}
    </section>
  );
}

export function FormField({ id, label, error, hint, children }: {
  id: string;
  label: string;
  error?: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id} className="text-label-lg">{label}</Label>
      {children}
      {error ? <p className="text-label-sm text-danger">{error}</p> : hint ? <p className="text-label-sm text-text-muted">{hint}</p> : null}
    </div>
  );
}

export const inputClass = "h-12 rounded-xl bg-surface-tint px-4 text-body-md";

/** Monto en guaraníes: muestra "50.000" y entrega un entero. */
export function MoneyInput({ id, value, onChange, invalid }: {
  id: string;
  value: number | null;
  onChange: (v: number | null) => void;
  invalid?: boolean;
}) {
  return (
    <div className="relative">
      <span className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-body-md text-text-muted">Gs.</span>
      <Input
        id={id}
        inputMode="numeric"
        autoComplete="off"
        aria-invalid={invalid || undefined}
        className={cn(inputClass, "pl-12 tabular-nums")}
        value={value === null ? "" : formatGs(value).replace("Gs. ", "")}
        onChange={(e) => onChange(e.target.value.trim() === "" ? null : parseGs(e.target.value))}
      />
    </div>
  );
}

export function ActiveBadge({ active }: { active: boolean }) {
  return active ? (
    <Badge className="rounded-full bg-success-bg text-on-success-bg">Activo</Badge>
  ) : (
    <Badge className="rounded-full bg-neutral-bg text-on-neutral-bg">Inactivo</Badge>
  );
}

/** Fila de lista seleccionable (48 px+). */
export function ListRow({ selected, onClick, children, label }: {
  selected: boolean;
  onClick: () => void;
  children: ReactNode;
  label: string;
}) {
  return (
    <li>
      <button
        type="button"
        aria-label={label}
        aria-pressed={selected}
        onClick={onClick}
        className={cn(
          "flex min-h-16 w-full items-center gap-4 px-5 py-3 text-left transition-colors duration-100 hover:bg-surface-tint",
          selected && "bg-surface-tint shadow-[inset_3px_0_0_var(--color-primary)]",
        )}
      >
        {children}
      </button>
    </li>
  );
}

export function Initials({ name, url, size = 48 }: { name: string; url: string | null; size?: number }) {
  const initials = name.split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase();
  return url ? (
    // eslint-disable-next-line @next/next/no-img-element -- fotos de Storage, tamaño chico
    <img src={url} alt="" width={size} height={size} className="shrink-0 rounded-full object-cover" style={{ width: size, height: size }} />
  ) : (
    <span aria-hidden className="flex shrink-0 items-center justify-center rounded-full bg-info-bg font-display text-headline-sm text-on-info-bg"
      style={{ width: size, height: size }}>
      {initials}
    </span>
  );
}
