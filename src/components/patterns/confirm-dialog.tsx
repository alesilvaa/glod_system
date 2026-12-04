"use client";

import type { ReactNode } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";

/**
 * Confirmar una acción que no lleva motivo (quitar a alguien del equipo, desactivar una sucursal).
 * Para anulaciones con motivo, usar ReasonDialog.
 */
export function ConfirmDialog({ open, title, description, confirmLabel, destructive = true, pending = false, onConfirm, onClose }: {
  open: boolean;
  title: string;
  description: ReactNode;
  confirmLabel: string;
  destructive?: boolean;
  pending?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}) {
  return (
    <Dialog open={open} onOpenChange={(o) => !o && !pending && onClose()}>
      <DialogContent className="rounded-2xl text-text-main sm:max-w-md">
        <DialogTitle className="font-display text-headline-md uppercase">{title}</DialogTitle>
        <DialogDescription>{description}</DialogDescription>
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="ghost" size="touch" disabled={pending} onClick={onClose}>Cancelar</Button>
          <Button variant={destructive ? "destructive" : "default"} size="touch" disabled={pending} onClick={onConfirm}>
            {pending ? <Loader2 className="animate-spin" /> : null} {confirmLabel}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
