"use client";

import { useState } from "react";
import { ArrowRight, Monitor, QrCode, RotateCcw, Smartphone, Ticket, Users } from "lucide-react";
import { cn } from "@/lib/utils";

const STEPS = [
  {
    title: "Sacá tu número",
    description: "Al llegar, tu cliente escanea el QR de la entrada o de la pantalla y saca su número desde el navegador.",
    icon: QrCode,
    action: "Sacar mi número de prueba",
  },
  {
    title: "Mirá tu turno",
    description: "En el celular puede ver su número, cuántas personas faltan y una espera aproximada.",
    icon: Smartphone,
    action: "Simular el llamado",
  },
  {
    title: "Pasá al sillón",
    description: "Cuando tu equipo lo llama, el cliente ve el mismo número en su celular y en la pantalla del local.",
    icon: Monitor,
    action: "Volver a empezar",
  },
] as const;

export function QrFlowShowcase() {
  const [step, setStep] = useState(0);
  const current = STEPS[step];
  const called = step === 2;

  return (
    <section id="como-funciona" aria-labelledby="flow-title" className="scroll-mt-22 bg-[#f6f7fc] text-[#141a30]">
      <div className="mx-auto max-w-[1360px] px-5 py-16 sm:px-8 lg:px-12 lg:py-24">
        <div className="max-w-2xl">
          <p className="mb-3 text-sm font-semibold text-[#2845b3]">Cómo funciona</p>
          <h2 id="flow-title" className="text-[clamp(2rem,5vw,3.55rem)] leading-[1.05] font-semibold tracking-[-0.055em]">
            Del QR al sillón
          </h2>
          <p className="mt-4 max-w-[48ch] text-base leading-7 text-[#48536e] sm:text-lg">
            Probá el recorrido que hace un cliente al llegar a tu barbería.
          </p>
        </div>

        <div className="mt-8 grid gap-5 lg:mt-10 lg:grid-cols-[0.85fr_1.15fr] lg:gap-8">
          <div className="flex flex-col justify-center">
            <ol className="space-y-2">
              {STEPS.map(({ title, description, icon: Icon }, index) => (
                <li
                  key={title}
                  aria-current={index === step ? "step" : undefined}
                  className={cn(
                    "flex gap-4 rounded-2xl border p-4 sm:p-5",
                    index === step ? "border-[#c5cff9] bg-[#eaf0ff]" : "border-[#dce1f0] bg-white",
                  )}
                >
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[#dfe7ff] text-[#2244bd]">
                    <Icon aria-hidden className="size-5" />
                  </span>
                  <div>
                    <h3 className="text-base font-semibold">{title}</h3>
                    <p className="mt-1 text-sm leading-6 text-[#48536e]">{description}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>

          <div className="flex flex-col rounded-3xl border border-[#28345c] bg-[radial-gradient(ellipse_at_80%_0%,#283769,#131a30_65%)] p-4 text-white sm:p-6 lg:p-8">
            <div className="flex items-center justify-between gap-2 pb-5 text-sm sm:pb-6">
              <span className="font-semibold">Barbería de ejemplo</span>
              <span className="text-right text-xs text-[#c2cce9]">Demostración interactiva</span>
            </div>
            <div className="grid flex-1 gap-2.5 sm:gap-4 min-[360px]:grid-cols-2">
              <div className="flex min-w-0 flex-col rounded-2xl bg-[#f5f7ff] px-2.5 py-4 text-center text-[#19223d] sm:px-4" aria-live="polite" aria-atomic="true">
                <p className="flex items-center justify-center gap-1.5 text-xs font-semibold sm:text-sm"><Smartphone aria-hidden className="size-4 shrink-0" /> Celular</p>
                <div className="flex min-h-36 flex-1 flex-col items-center justify-center gap-2 pt-3">
                  {step === 0 ? (
                    <>
                      <QrCode aria-hidden className="size-15 rounded-xl bg-white p-2 text-[#213b91]" />
                      <p className="text-sm font-semibold">Escaneá el QR</p>
                    </>
                  ) : (
                    <>
                      <p className="text-xs font-semibold text-[#48536e]">{called ? "¡Te toca!" : "Tu número"}</p>
                      <p className="num text-6xl leading-none font-bold text-[#244cda]">#07</p>
                      <p className="text-xs font-semibold sm:text-sm">{called ? "Pasá al sillón 2" : "Faltan 2 personas · ~15 min"}</p>
                    </>
                  )}
                </div>
              </div>
              <div className="flex min-w-0 flex-col rounded-2xl border border-[#4b5b8a] bg-[#151d36] px-2.5 py-4 text-center sm:px-4" aria-live="polite" aria-atomic="true">
                <p className="flex items-center justify-center gap-1.5 text-xs font-semibold sm:text-sm"><Monitor aria-hidden className="size-4 shrink-0" /> Pantalla del local</p>
                <div className="flex min-h-36 flex-1 flex-col items-center justify-center gap-2 pt-3">
                  <p className="text-xs text-[#c2cce9]">Ahora llamando</p>
                  <p className={cn("num rounded-xl px-3 py-1 text-5xl leading-none font-bold sm:text-6xl", called ? "bg-[#3455df]" : "bg-[#303b61]")}>
                    {called ? "#07" : "#04"}
                  </p>
                  <p className="text-xs font-semibold sm:text-sm">{called ? "Sillón 2 · Marcos" : "Sillón 1 · Diego"}</p>
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setStep((step + 1) % STEPS.length)}
              className="mt-5 inline-flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#3959eb] px-3 text-sm font-semibold text-white transition-colors hover:bg-[#2c48c9] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white sm:mt-6 sm:self-start sm:px-5"
            >
              {current.action}
              {called ? <RotateCcw aria-hidden className="size-4" /> : step === 0 ? <Ticket aria-hidden className="size-4" /> : <ArrowRight aria-hidden className="size-4" />}
            </button>
          </div>
        </div>
        <p className="mt-5 flex items-center gap-2 text-sm text-[#48536e]">
          <Users aria-hidden className="size-4 shrink-0 text-[#2845b3]" /> También podés dar un número desde el mostrador.
        </p>
      </div>
    </section>
  );
}
