import { Suspense } from "react";
import { RoleGate } from "@/components/layout/role-gate";
import { LoadingState } from "@/components/states/states";

// Guarda de sesión/rol: puede no renderizar la página (sin permiso o redirección), así que bloquea en el servidor.
export const instant = false;

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<LoadingState variant="brand" label="Abriendo tu panel…" className="p-6" />}>
      <RoleGate surface="dashboard" path="/panel">
        {children}
      </RoleGate>
    </Suspense>
  );
}
