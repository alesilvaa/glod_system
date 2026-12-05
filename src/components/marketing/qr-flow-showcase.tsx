"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowRight, Check, Monitor, RotateCcw, Scissors, Smartphone } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { GlodMark } from "@/components/layout/glod-mark";
import { DrawCheck, GLOD_EASE, RollingGs } from "@/components/motion/primitives";
import { formatGs } from "@/lib/money";
import type { DisplayState } from "@/modules/core/queue/public/display-schema";
import { PublicNumberHeader, PublicQueueStatus } from "@/modules/core/queue/public/public-number-status";
import { TakeNumberFields, type PublicBranch } from "@/modules/core/queue/public/take-number-form";
import { TurnTrackerView, type PublicTurn } from "@/modules/core/queue/public/turn-tracker";
import { TvBoardView } from "@/modules/core/queue/public/tv-board";
import { demoSnapshot, useDemoTour, VISIT, type DemoStep } from "./demo-tour";

const STEPS = [
  { id: 0, title: "Sacá un número", short: "Llegada", detail: "Carlos llegó a la barbería. Tocá «Sacar mi número» en su celular para entrar a la fila.", action: "Sacar el número 18", next: 1 },
  { id: 1, title: "Seguí la espera", short: "Espera", detail: "Hay dos personas antes que Carlos. Cuando se libera el sillón 2, Diego llama al 18.", action: "Llamar al 18", next: 2 },
  { id: 2, title: "Llamá al sillón", short: "Sillón", detail: "El 18 aparece en ambas pantallas. Al terminar, Diego registra el corte clásico de Carlos.", action: "Registrar el corte", next: 3 },
  { id: 3, title: "Registrá el cobro", short: "Cobro", detail: "El corte ya figura a nombre de Diego. Carlos paga en efectivo en el mostrador.", action: "Cobrar Gs. 50.000", next: 4 },
  { id: 4, title: "Revisá el cierre", short: "Caja", detail: "Los Gs. 50.000 ya están en caja y el corte figura en el reporte de Diego.", action: "Volver a empezar", next: 0 },
] as const;

const ORG = "Barbería Central";
const BRANCH = "Casa Central";
const STAFF: PublicBranch["staff"] = [{ id: "demo-diego", name: VISIT.barber, status: "busy", photo_url: null }];
const CALLED = { ticket_no: VISIT.no, name: VISIT.name, staff: VISIT.barber, chair: VISIT.chair, photo_url: null };
const PREVIOUS = { ticket_no: 15, name: "Mauro", staff: "Marcos", chair: "Sillón 1", photo_url: null };

function tvState(step: DemoStep): DisplayState {
  const { waiting } = demoSnapshot(step);
  return {
    org_name: ORG, branch_name: BRANCH, slug: "demo", qr_enabled: true,
    now: step < 2 ? "2026-11-28T19:20:00Z" : "2026-11-28T19:35:00Z",
    calling: [step === 2 ? CALLED : PREVIOUS],
    in_service: [{ ticket_no: step === 2 ? 17 : 14, name: step === 2 ? "Ana" : "Mati", staff: "Leo", chair: "Sillón 3", photo_url: null }],
    waiting_count: waiting.length, next: waiting,
  };
}

/** Conserva las proporciones de la vista original dentro del marco de demostración. */
function DemoScreen({ device, originalWidth, interactive = false, children }: { device: "phone" | "tv"; originalWidth: number; interactive?: boolean; children: ReactNode }) {
  const viewport = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const node = viewport.current;
    if (!node) return;
    const resize = () => {
      if (node.clientWidth > 0) node.style.setProperty("--demo-scale", String(node.clientWidth / originalWidth));
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(node);
    return () => observer.disconnect();
  }, [originalWidth]);

  return (
    <div className={`glod-demo-device glod-demo-device--${device}`}>
      <p className="glod-demo-device-label">
        {device === "phone" ? <><Smartphone aria-hidden /> Celular del cliente</> : <><Monitor aria-hidden /> TV del local</>}
      </p>
      <div className="glod-demo-frame">
        <div ref={viewport} className="glod-demo-viewport">
          <div className="glod-demo-canvas" inert={!interactive}>{children}</div>
        </div>
      </div>
    </div>
  );
}

function Checkout({ paid }: { paid: boolean }) {
  const { cash, total, diegoServices } = demoSnapshot(paid ? 4 : 3);
  return (
    <div className="tour-checkout" data-paid={paid}>
      <motion.div
        className="tour-receipt"
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28, ease: GLOD_EASE }}
      >
        <div className="tour-receipt-head"><span>Mostrador</span><b>Turno #{VISIT.no}</b></div>
        <h3>{VISIT.name}</h3>
        <span className="tour-receipt-state">
          {paid ? <DrawCheck className="size-4" strokeWidth={2.4} /> : null}
          {paid ? "Cobrado en efectivo" : "Pendiente de cobro"}
        </span>
        <dl>
          <div><dt>Servicio</dt><dd>{VISIT.service}</dd></div>
          <div><dt>Barbero</dt><dd>{VISIT.barber} · {VISIT.chair}</dd></div>
          <div><dt>Importe</dt><dd>{formatGs(VISIT.price)}</dd></div>
        </dl>
      </motion.div>
      <motion.div
        className="tour-ledger"
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, delay: 0.05, ease: GLOD_EASE }}
      >
        <h3>Caja del día</h3>
        <span>Total cobrado</span>
        <strong><RollingGs value={total} /></strong>
        <dl>
          <div><dt>Efectivo</dt><dd>{formatGs(cash)}</dd></div>
          <div><dt>Servicios de Diego</dt><dd>{diegoServices} cortes</dd></div>
        </dl>
        <p>{paid ? "Incluye el cobro del turno 18." : "El corte de Carlos está listo para cobrar."}</p>
      </motion.div>
    </div>
  );
}

export function QrFlowShowcase({ qrSvg, publicUrl }: { qrSvg: string; publicUrl: string }) {
  const { step, setStep } = useDemoTour();
  const [device, setDevice] = useState<"phone" | "tv">("phone");
  const action = useRef<HTMLButtonElement>(null);
  const current = STEPS[step];
  const tv = tvState(step);
  const turn: PublicTurn = {
    ticket_no: VISIT.no, name: VISIT.name, status: step === 2 ? "called" : "waiting",
    org_name: ORG, slug: "demo", branch_name: BRANCH, requested_staff: VISIT.barber,
    served_by: step === 2 ? { name: VISIT.barber, chair: VISIT.chair } : null,
    ahead: 2, wait_min: 15, now_serving: { ticket_no: PREVIOUS.ticket_no, chair: PREVIOUS.chair },
    is_today: true, can_cancel: false,
  };

  function showStep(next: DemoStep) {
    setStep(next);
    if (next === 0) setDevice("phone");
  }

  return (
    <div className="glod-queue-workbench" data-step={step}>
      <div className="glod-queue-guide">
        <h3>Probá el recorrido</h3>
        <ol className="glod-queue-steps" aria-label="Etapas de la demostración">
          {STEPS.map(({ id, title, short }) => {
            const done = id < step;
            return (
              <li key={id} data-done={done}>
                <button type="button" aria-label={title} aria-pressed={id === step} onClick={() => showStep(id)}>
                  <span className="glod-step-index" aria-hidden>{done ? <Check /> : id + 1}</span>
                  <span className="glod-step-long">{title}</span><span className="glod-step-short">{short}</span>
                </button>
              </li>
            );
          })}
        </ol>
      </div>
      <div className="glod-queue-scene" data-device={device}>
        <AnimatePresence mode="wait" initial={false}>
          {step < 3 ? (
            <motion.div
              key="devices"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.22, ease: GLOD_EASE }}
              className="w-full"
            >
              <div className="glod-queue-device-controls" role="group" aria-label="Pantalla de la demostración">
                <button type="button" aria-pressed={device === "phone"} onClick={() => setDevice("phone")}><Smartphone aria-hidden /> Celular</button>
                <button type="button" aria-pressed={device === "tv"} onClick={() => setDevice("tv")}><Monitor aria-hidden /> TV del local</button>
              </div>
              <div className="glod-queue-devices">
                <DemoScreen device="tv" originalWidth={1280}>
                  <TvBoardView state={tv} now={tv.now} qrSvg={qrSvg} publicUrl={publicUrl} preview />
                </DemoScreen>
                <DemoScreen device="phone" originalWidth={390} interactive={step === 0}>
                  {step === 0 ? (
                    <div className="flex min-h-full flex-col gap-4 bg-app-bg p-4 text-on-app-bg">
                      <GlodMark />
                      <PublicNumberHeader orgName={ORG} />
                      <PublicQueueStatus waiting={2} waitMinutes={15} />
                      <form className="flex flex-col gap-4 rounded-2xl bg-surface p-5 text-text-main" onSubmit={(event) => {
                        event.preventDefault();
                        showStep(1);
                        action.current?.focus({ preventScroll: true });
                      }}>
                        <TakeNumberFields example name={VISIT.name} staff={STAFF} staffId="demo-diego" />
                      </form>
                    </div>
                  ) : (
                    <div className="flex min-h-full flex-col bg-app-bg p-4 text-on-app-bg">
                      <TurnTrackerView turn={turn} alerted={step === 2} />
                    </div>
                  )}
                </DemoScreen>
              </div>
            </motion.div>
          ) : (
            <motion.div
              key="checkout"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.22, ease: GLOD_EASE }}
              className="w-full"
            >
              <Checkout paid={step === 4} />
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      <div className="glod-queue-playback">
        <span className="tour-stub" aria-hidden>№ 018</span>
        <p role="status">{current.detail}</p>
        <button ref={action} type="button" className="glod-button glod-queue-action" onClick={() => showStep(current.next)}>
          {current.action}{step === 4 ? <RotateCcw aria-hidden /> : step === 2 ? <Scissors aria-hidden /> : <ArrowRight aria-hidden />}
        </button>
      </div>
    </div>
  );
}
