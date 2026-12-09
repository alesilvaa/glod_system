"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatPhone } from "@/lib/phone";
import { createClient } from "@/lib/supabase/client";
import { useQueueAction } from "../client";
import type { QueueStaff, QueueVisit, ServiceOption } from "../types";

const field = "h-12 rounded-xl bg-surface-tint px-4 text-body-md";
const select = "h-12 w-full rounded-xl border border-input bg-surface-tint px-3 text-body-md";

/** Corregir un turno en espera: nombre, celular, barbero pedido y servicio. */
export function EditVisitDialog({ visit, branchId, staff, services, onClose }: {
  visit: QueueVisit | null; branchId: string; staff: QueueStaff[]; services: ServiceOption[]; onClose: () => void;
}) {
  const action = useQueueAction(branchId);
  const [name, setName] = useState(visit?.customer_name ?? "");
  const [phone, setPhone] = useState("");
  const [staffId, setStaffId] = useState(visit?.requested_staff_id ?? "");
  const [serviceId, setServiceId] = useState(visit?.estimated_service_id ?? "");

  // El celular no viaja en la fila (la ven los barberos): se lee al abrir.
  useEffect(() => {
    if (!visit) return;
    createClient().rpc("get_visit_contact", { _visit: visit.id })
      .then(({ data }) => setPhone(formatPhone((data as { customer_phone: string | null } | null)?.customer_phone)));
  }, [visit]);

  return (
    <Dialog open={visit !== null} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="rounded-2xl text-text-main sm:max-w-lg">
        <DialogTitle className="font-display text-headline-md uppercase">Corregir turno #{visit?.ticket_no}</DialogTitle>
        <DialogDescription>Mantiene su número y su lugar en la fila.</DialogDescription>
        <form className="flex flex-col gap-4" onSubmit={(e) => {
          e.preventDefault();
          if (!visit) return;
          action.mutate({ fn: "update_visit", args: {
            _visit: visit.id, _customer_name: name, _customer_phone: phone,
            _requested_staff: (staffId || null) as string, _service: (serviceId || null) as string,
          } }, { onSuccess: () => { toast.success(`Turno #${visit.ticket_no} corregido`); onClose(); } });
        }}>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-2">
              <Label htmlFor="edit-name" className="text-label-lg">Nombre del cliente</Label>
              <Input id="edit-name" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} className={field} />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="edit-phone" className="text-label-lg">Celular (opcional)</Label>
              <Input id="edit-phone" type="tel" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} className={field} />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="edit-staff" className="text-label-lg">Barbero</Label>
              <select id="edit-staff" className={select} value={staffId} onChange={(e) => setStaffId(e.target.value)}>
                <option value="">Cualquiera (el más rápido)</option>
                {staff.map((s) => <option key={s.id} value={s.id}>{s.display_name}</option>)}
              </select>
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="edit-service" className="text-label-lg">Servicio estimado</Label>
              <select id="edit-service" className={select} value={serviceId} onChange={(e) => setServiceId(e.target.value)}>
                <option value="">Sin definir</option>
                {services.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </div>
          </div>
          <div className="flex gap-2">
            <Button type="submit" size="touch-lg" disabled={action.isPending || !name.trim()}>Guardar</Button>
            <Button type="button" variant="ghost" size="touch-lg" onClick={onClose}>Cancelar</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
