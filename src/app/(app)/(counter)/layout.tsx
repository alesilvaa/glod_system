import { Suspense } from "react";
import { SurfaceGate } from "@/components/layout/app-frame";
import { LoadingState } from "@/components/states/states";
import { CounterNavSlot } from "./counter-nav-slot";

// Puede no renderizar la página (sin permiso o redirección), así que bloquea en el servidor.
export const instant = false;

/** El marco (menú) lo pone `(app)/layout.tsx`; acá el permiso y las pestañas del cajero. */
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<LoadingState className="p-6" />}>
      <SurfaceGate surface="counter" path="/mostrador">
        <CounterNavSlot />
        {children}
      </SurfaceGate>
    </Suspense>
  );
}
