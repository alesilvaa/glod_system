"use client";

import { useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Check, ChevronDown, CircleDashed, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { nextStep, SETUP_STEPS, type SetupSteps } from "../setup";

const key = (orgId: string) => `glod:primeros-pasos-oculto:${orgId}`;
const listeners = new Set<() => void>();
const subscribe = (fn: () => void) => { listeners.add(fn); return () => listeners.delete(fn); };

/** Tarjeta compacta con el próximo paso; "Ver todos" despliega la lista. Se oculta por negocio. */
export function SetupChecklist({ orgId, steps }: { orgId: string; steps: SetupSteps }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  // En el servidor se muestra; en el navegador se respeta si la persona la ocultó.
  const hidden = useSyncExternalStore(subscribe, () => localStorage.getItem(key(orgId)) === "1", () => false);
  if (hidden) return null;
  const done = SETUP_STEPS.filter((s) => steps[s.key]).length;
  const next = nextStep(steps);
  if (!next) return null;
  const hide = () => { localStorage.setItem(key(orgId), "1"); listeners.forEach((fn) => fn()); };

  return (
    <section aria-label="Primeros pasos" className="mx-4 mt-4 flex flex-col gap-3 rounded-2xl bg-surface p-4 text-text-main lg:mx-6">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1">
          <p className="text-label-sm uppercase tracking-wider text-primary">Primeros pasos · {done} de {SETUP_STEPS.length}</p>
          <h2 className="text-body-lg font-semibold">{next.title}</h2>
          <p className="text-body-md text-text-muted">{next.hint}</p>
        </div>
        <Button variant="ghost" size="icon-touch" aria-label="Ocultar primeros pasos" className="-mt-1 -mr-1 shrink-0" onClick={hide}><X /></Button>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-neutral-bg" role="progressbar" aria-label="Avance" aria-valuemin={0} aria-valuemax={SETUP_STEPS.length} aria-valuenow={done}>
        <div className="h-full rounded-full bg-primary" style={{ width: `${(done / SETUP_STEPS.length) * 100}%` }} />
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {pathname === next.href ? null : (
          <Link href={next.href} className="flex h-12 items-center rounded-xl bg-primary px-4 text-body-md text-primary-foreground">{next.cta}</Link>
        )}
        <Button variant="ghost" size="touch" aria-expanded={open} onClick={() => setOpen(!open)}>
          {open ? "Ver menos" : "Ver todos"} <ChevronDown className={cn("transition-transform", open && "rotate-180")} />
        </Button>
      </div>
      {open ? (
        <ol className="flex flex-col divide-y divide-border-subtle">
          {SETUP_STEPS.map((s) => (
            <li key={s.key} className="flex items-center gap-3 py-2">
              {steps[s.key] ? <Check aria-hidden className="size-5 shrink-0 text-success" /> : <CircleDashed aria-hidden className="size-5 shrink-0 text-text-muted" strokeWidth={1.75} />}
              <span className={cn("min-w-0 flex-1 text-body-md", steps[s.key] && "text-text-muted line-through")}>
                {s.title}<span className="sr-only">{steps[s.key] ? ": hecho" : ": pendiente"}</span>
              </span>
              {!steps[s.key] && pathname !== s.href ? <Link href={s.href} className="flex h-12 shrink-0 items-center px-2 text-label-lg text-primary">{s.cta}</Link> : null}
            </li>
          ))}
        </ol>
      ) : null}
    </section>
  );
}
