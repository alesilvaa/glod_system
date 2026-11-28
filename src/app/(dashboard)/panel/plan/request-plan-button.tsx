"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { requestPlan } from "./actions";

export function RequestPlanButton({ plan, label, requested }: { plan: string; label: string; requested: boolean }) {
  const [pending, start] = useTransition();
  return (
    <Button size="touch" className="w-full" variant={requested ? "secondary" : "default"} disabled={pending || requested}
      onClick={() => start(async () => {
        const res = await requestPlan(plan);
        if (res.ok) toast.success("¡Listo! Te esperamos con el comprobante para activarlo.");
        else toast.error(res.error ?? "No pudimos registrar el pedido.");
      })}>
      {requested ? "Pedido enviado" : label}
    </Button>
  );
}
