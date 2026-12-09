import { Suspense } from "react";
import { RoleGate } from "@/components/layout/app-frame";
import { BarberNav } from "@/components/layout/barber-nav";
import { LoadingState } from "@/components/states/states";

// Guarda de sesión/rol: puede no renderizar la página (sin permiso o redirección), así que bloquea en el servidor.
export const instant = false;

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<LoadingState variant="brand" label="Preparando tu fila…" className="p-6" />}>
      <RoleGate surface="barber" path="/mi-fila">
        <BarberNav />
        {children}
      </RoleGate>
    </Suspense>
  );
}
