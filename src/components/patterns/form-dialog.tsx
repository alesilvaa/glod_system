"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { useIsWide } from "./use-media-query";

/**
 * Ventana para crear o editar. En pantallas anchas, centrada; en celular, hoja desde abajo.
 * Guardar y Cancelar siempre visibles (pie fijo). Con cambios sin guardar, pide confirmar antes de cerrar.
 * Montarla solo mientras está abierta (`{open ? <FormDialog open … /> : null}`) para que arranque con datos frescos.
 */
export function FormDialog({
  open, onOpenChange, title, description, children, submitLabel = "Guardar", onSubmit, pending = false,
  dirty = false, canSubmit = true, footerStart, size = "md",
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: ReactNode;
  children: ReactNode;
  submitLabel?: string;
  onSubmit: () => void;
  pending?: boolean;
  /** Hay cambios sin guardar: cerrar pide confirmación. */
  dirty?: boolean;
  canSubmit?: boolean;
  /** Acción secundaria a la izquierda del pie (p. ej. "Desactivar"). */
  footerStart?: ReactNode;
  size?: "md" | "lg";
}) {
  const wide = useIsWide();
  const [confirming, setConfirming] = useState(false);

  const requestClose = () => {
    if (pending) return;
    if (dirty && !confirming) { setConfirming(true); return; }
    setConfirming(false);
    onOpenChange(false);
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!pending && canSubmit) onSubmit();
  };

  const footer = confirming ? (
    <div role="alert" className="flex flex-wrap items-center justify-between gap-2 border-t border-border-subtle bg-danger-bg/50 px-5 py-3">
      <span className="text-label-lg text-on-danger-bg">Tenés cambios sin guardar.</span>
      <div className="flex gap-2">
        <Button type="button" variant="ghost" size="touch" onClick={() => setConfirming(false)}>Seguir editando</Button>
        <Button type="button" variant="destructive" size="touch" onClick={() => { setConfirming(false); onOpenChange(false); }}>Descartar</Button>
      </div>
    </div>
  ) : (
    <div className="flex flex-wrap items-center gap-2 border-t border-border-subtle px-5 py-3">
      {footerStart ? <div className="mr-auto">{footerStart}</div> : null}
      <Button type="button" variant="ghost" size="touch" onClick={requestClose} disabled={pending} className={footerStart ? undefined : "sm:ml-auto"}>Cancelar</Button>
      {/* En celular, la acción principal ocupa el resto de la fila (no se cae a otra línea). */}
      <Button type="submit" size="touch" disabled={pending || !canSubmit} className="min-w-28 flex-1 sm:flex-none">
        {pending ? <Loader2 className="animate-spin" /> : null} {submitLabel}
      </Button>
    </div>
  );

  const body = (
    <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col" noValidate>
      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-5 pb-5">{children}</div>
      {footer}
    </form>
  );

  if (wide) {
    return (
      <Dialog open={open} onOpenChange={(o) => (o ? onOpenChange(true) : requestClose())}>
        <DialogContent className={cn("flex max-h-[90dvh] flex-col gap-0 overflow-hidden rounded-2xl bg-surface p-0 text-text-main", size === "lg" ? "sm:max-w-2xl" : "sm:max-w-lg")}>
          <div className="flex flex-col gap-1 px-5 pt-5 pb-4 pr-14">
            <DialogTitle className="font-display text-headline-md uppercase">{title}</DialogTitle>
            {description ? <DialogDescription className="text-body-md text-text-muted">{description}</DialogDescription> : null}
          </div>
          {body}
        </DialogContent>
      </Dialog>
    );
  }
  return (
    <Sheet open={open} onOpenChange={(o) => (o ? onOpenChange(true) : requestClose())}>
      <SheetContent side="bottom" className="flex max-h-[92dvh] flex-col gap-0 rounded-t-2xl bg-surface p-0 pb-[env(safe-area-inset-bottom)] text-text-main">
        <div className="flex flex-col gap-1 px-5 pt-5 pb-4 pr-14">
          <SheetTitle className="font-display text-headline-md uppercase">{title}</SheetTitle>
          {description ? <SheetDescription className="text-body-md text-text-muted">{description}</SheetDescription> : null}
        </div>
        {body}
      </SheetContent>
    </Sheet>
  );
}
