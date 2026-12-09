import { Suspense } from "react";
import { AppFrame } from "@/components/layout/app-frame";
import { LoadingState } from "@/components/states/states";

// Lee la sesión para elegir el marco (menú lateral o barra), así que bloquea en el servidor.
export const instant = false;

/**
 * Marco compartido de `(dashboard)` y `(counter)`: se arma una sola vez y queda montado al navegar
 * entre /panel y /mostrador. Cada grupo solo agrega su control de permisos.
 */
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<LoadingState variant="brand" label="Abriendo Glød…" className="p-6" />}>
      <AppFrame>{children}</AppFrame>
    </Suspense>
  );
}
