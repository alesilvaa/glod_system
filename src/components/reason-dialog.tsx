"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

/** Confirmar una anulación con motivo obligatorio. Usar `key` para limpiar el motivo entre usos. */
export function ReasonDialog({ open, title, description, placeholder, pending, onConfirm, onClose }: {
  open: boolean;
  title: string;
  description: string;
  placeholder: string;
  pending: boolean;
  onConfirm: (reason: string) => void;
  onClose: () => void;
}) {
  const [reason, setReason] = useState("");
  const valid = reason.trim().length >= 3;
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="rounded-2xl text-text-main sm:max-w-md">
        <DialogTitle className="font-display text-headline-md uppercase">{title}</DialogTitle>
        <DialogDescription>{description}</DialogDescription>
        <form className="flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); if (valid && !pending) onConfirm(reason.trim()); }}>
          <div className="flex flex-col gap-2">
            <Label htmlFor="void-reason" className="text-label-lg">Motivo</Label>
            <Input id="void-reason" autoFocus maxLength={200} value={reason} onChange={(e) => setReason(e.target.value)}
              placeholder={placeholder} className="h-12 rounded-xl bg-surface-tint px-4 text-body-md" />
          </div>
          <Button type="submit" variant="destructive" size="touch-lg" disabled={!valid || pending}>{title}</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
