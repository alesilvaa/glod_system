"use client";

import type { ReactNode } from "react";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { useIsWide } from "./use-media-query";

/**
 * Panel con el detalle de un registro (cliente, venta, barbero, movimientos de stock):
 * al costado en pantallas anchas, desde abajo en celular. Para editar, abrir una FormDialog.
 */
export function DetailSheet({ open, onOpenChange, title, description, actions, children }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: ReactNode;
  /** Botones arriba (Editar, WhatsApp…). */
  actions?: ReactNode;
  children: ReactNode;
}) {
  const wide = useIsWide();
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side={wide ? "right" : "bottom"}
        className={wide
          ? "w-full gap-0 bg-surface p-0 text-text-main sm:max-w-lg"
          : "max-h-[92dvh] gap-0 rounded-t-2xl bg-surface p-0 pb-[env(safe-area-inset-bottom)] text-text-main"}>
        <div className="flex flex-col gap-3 border-b border-border-subtle px-5 pt-5 pb-4 pr-14">
          <div className="flex flex-col gap-1">
            <SheetTitle className="font-display text-headline-md uppercase">{title}</SheetTitle>
            {description ? <SheetDescription className="text-body-md text-text-muted">{description}</SheetDescription> : null}
          </div>
          {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
        </div>
        <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto p-5">{children}</div>
      </SheetContent>
    </Sheet>
  );
}
