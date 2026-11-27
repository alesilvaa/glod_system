import type { ReactNode } from "react";
import { GlodMark } from "@/components/layout/glod-mark";

/** Pantalla dividida de acceso (6.1): mensaje en azul + tarjeta blanca. En celular, solo la tarjeta. */
export function AuthShell({ eyebrow, title, description, children }: {
  eyebrow: string;
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <div className="grid min-h-dvh flex-1 lg:grid-cols-[5fr_7fr]">
      <aside className="hidden flex-col justify-between bg-app-bg p-12 lg:flex">
        <GlodMark subtitle="Gestión para barberías · Paraguay" />
        <div className="flex flex-col gap-4">
          <h2 className="font-display text-[52px] leading-[1.05] font-bold uppercase">
            Ordená la sala, cobrá rápido y controlá cada sucursal
          </h2>
          <p className="max-w-md text-body-lg text-on-blue-muted">
            Turnos por orden de llegada con QR en puerta, pantalla de espera en vivo, servicios por barbero, stock y
            cierre de caja diario.
          </p>
        </div>
        <p className="border-t border-app-border pt-6 text-label-lg">Planes desde Gs. 99.000/mes · 10 días gratis</p>
      </aside>
      <main className="flex items-center justify-center bg-app-bg p-4 lg:bg-surface-tint lg:p-12">
        <div className="w-full max-w-md">
          <div className="mb-6 lg:hidden">
            <GlodMark subtitle="Gestión para barberías · Paraguay" />
          </div>
          <section className="rounded-2xl border border-border-subtle bg-surface p-6 text-text-main sm:p-10">
            <p className="text-label-sm uppercase tracking-wider text-primary">{eyebrow}</p>
            <h1 className="mt-1 font-display text-headline-lg uppercase">{title}</h1>
            {description ? <p className="mt-2 text-body-md text-text-muted">{description}</p> : null}
            <div className="mt-6">{children}</div>
          </section>
        </div>
      </main>
    </div>
  );
}
