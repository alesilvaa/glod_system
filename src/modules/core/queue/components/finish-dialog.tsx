"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { formatGs } from "@/lib/money";
import type { QueueVisit, ServiceOption } from "../types";
import { ServicePicker } from "./bits";

/** Terminar un turno cargando lo que se hizo (para barberos sin usuario propio, desde el mostrador). */
export function FinishDialog({ visit, services, barberName, onClose, onFinish, pending }: {
  visit: QueueVisit | null;
  services: ServiceOption[];
  barberName: string;
  onClose: () => void;
  onFinish: (serviceIds: string[], chargeHere: boolean) => void;
  pending: boolean;
}) {
  const [selected, setSelected] = useState<string[]>(visit?.estimated_service_id ? [visit.estimated_service_id] : []);
  const total = services.filter((s) => selected.includes(s.id)).reduce((n, s) => n + s.priceGs, 0);
  const toggle = (id: string) => setSelected((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]));

  return (
    <Dialog open={visit !== null} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="rounded-2xl text-text-main sm:max-w-xl">
        <DialogTitle className="font-display text-headline-md uppercase">Terminar #{visit?.ticket_no} · {visit?.customer_name}</DialogTitle>
        <DialogDescription>¿Qué le hizo {barberName}?</DialogDescription>
        <ServicePicker services={services} selected={selected} onToggle={toggle} />
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border-subtle pt-4">
          <span className="text-body-md">Total: <strong className="num text-headline-md">{formatGs(total)}</strong></span>
          <div className="flex flex-wrap gap-2">
            <Button size="touch-lg" variant="secondary" disabled={pending || selected.length === 0} onClick={() => onFinish(selected, false)}>
              Enviar a cobro
            </Button>
            <Button size="touch-lg" disabled={pending || selected.length === 0} onClick={() => onFinish(selected, true)}>
              Terminar y cobrar
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
