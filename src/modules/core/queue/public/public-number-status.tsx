import type { ReactNode } from "react";
import { Users } from "lucide-react";
import { formatWait } from "@/lib/dates";

export function PublicNumberHeader({ orgName, children }: { orgName: string; children?: ReactNode }) {
  return (
    <header className="flex flex-wrap items-center justify-between gap-3">
      <div>
        <p className="text-label-sm uppercase tracking-wider text-on-blue-muted">Turnos por orden de llegada · Sin registro</p>
        <h1 className="font-display text-headline-lg uppercase">{orgName}</h1>
      </div>
      {children}
    </header>
  );
}

export function PublicQueueStatus({ waiting, waitMinutes, someoneFree = false }: { waiting: number; waitMinutes: number; someoneFree?: boolean }) {
  if (waiting === 0 && someoneFree) {
    return (
      <section className="flex items-center gap-3 rounded-2xl bg-success-bg p-4 text-on-success-bg" aria-label="Fila ahora">
        <span className="flex size-12 items-center justify-center rounded-full bg-surface text-success"><Users className="size-6" /></span>
        <div className="flex-1">
          <p className="text-body-lg font-semibold">No hay nadie esperando</p>
          <p className="text-label-lg">Pasá directo, te atienden ahora. Si querés, sacá tu número igual.</p>
        </div>
      </section>
    );
  }
  return (
    <section className="flex items-center gap-3 rounded-2xl bg-surface p-4 text-text-main" aria-label="Fila ahora">
      <span className="flex size-12 items-center justify-center rounded-full bg-surface-tint text-primary"><Users className="size-6" /></span>
      <div className="flex-1">
        <p className="text-body-lg">{waiting} {waiting === 1 ? "persona" : "personas"} en espera</p>
        <p className="text-label-sm text-text-muted">Espera {formatWait(waitMinutes)}</p>
      </div>
      <span className="rounded-full bg-success-bg px-3 py-1 text-label-sm text-on-success-bg">Abierto</span>
    </section>
  );
}
