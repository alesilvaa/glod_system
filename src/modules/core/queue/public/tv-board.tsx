"use client";

import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Clock, Maximize } from "lucide-react";
import { formatDayMonth, formatTime, formatWait } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { createClient } from "@/lib/supabase/client";
import { displaySchema, type DisplayState } from "./display-schema";


function useClock() {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    const tick = () => setNow(new Date());
    tick();
    const id = setInterval(tick, 15_000);
    return () => clearInterval(id);
  }, []);
  return now;
}

/** Pantalla de sala de espera (4.1): legible a 5 metros, se actualiza sola cada 5 s. */
export function TvBoard({ token, initial, qrSvg, publicUrl }: { token: string; initial: DisplayState; qrSvg: string | null; publicUrl: string }) {
  const q = useQuery({
    queryKey: ["tv", token],
    queryFn: async () => {
      const { data, error } = await createClient().rpc("get_display_state", { _display_token: token });
      if (error) throw error;
      return displaySchema.parse(data);
    },
    initialData: initial,
    refetchInterval: 5_000,
    refetchIntervalInBackground: true,
  });
  const s = q.data;
  const now = useClock();
  const [full, setFull] = useState(false);
  return <TvBoardView state={s} now={now} qrSvg={qrSvg} publicUrl={publicUrl} disconnected={q.isError}
    onFullscreen={full ? undefined : () => document.documentElement.requestFullscreen?.().then(() => setFull(true)).catch(() => {})} />;
}

export function TvBoardView({ state: s, now, qrSvg, publicUrl, disconnected, onFullscreen, preview = false }: {
  state: DisplayState;
  now: Date | string | null;
  qrSvg: string | null;
  publicUrl: string;
  disconnected?: boolean;
  onFullscreen?: () => void;
  preview?: boolean;
}) {
  const top = s.calling[0] ?? null;

  return (
    <div className={cn("flex flex-col gap-[calc(2*var(--tv-vh,1vh))] bg-app-bg p-[calc(2.5*var(--tv-vw,1vw))] text-on-app-bg", preview ? "min-h-full" : "min-h-dvh")}>
      <header className="flex items-center justify-between border-b border-app-border pb-[calc(1.5*var(--tv-vh,1vh))]">
        <div>
          <p className="font-display text-[clamp(28px,calc(2.6*var(--tv-vw,1vw)),56px)] font-bold uppercase leading-none">{s.org_name}</p>
          <p className="text-[clamp(14px,calc(1.1*var(--tv-vw,1vw)),22px)] text-on-blue-muted">{s.branch_name} · Turnos por orden de llegada</p>
        </div>
        <div className="flex items-center gap-4">
          {onFullscreen ? (
            <button type="button" onClick={onFullscreen}
              className="flex h-12 items-center gap-2 rounded-xl border border-app-border px-4 text-label-lg">
              <Maximize className="size-5" /> Pantalla completa
            </button>
          ) : null}
          <p className="flex items-center gap-3 rounded-2xl bg-app-bg-elevated px-5 py-3 font-display text-[clamp(24px,calc(2*var(--tv-vw,1vw)),44px)] font-bold tabular-nums">
            <Clock className="size-[1em]" /> {now ? `${formatTime(now)} · ${formatDayMonth(now)}` : ""}
          </p>
        </div>
      </header>

      <div className={cn("grid flex-1 gap-[calc(2*var(--tv-vw,1vw))]", preview ? "grid-cols-[3fr_2fr]" : "lg:grid-cols-[3fr_2fr]")}>
        <div className="flex flex-col gap-[calc(2*var(--tv-vh,1vh))]">
          <h2 className="font-display text-[clamp(22px,calc(1.8*var(--tv-vw,1vw)),40px)] font-bold uppercase">Ahora llamando</h2>
          <section aria-label="Ahora llamando" aria-live="assertive"
            className={cn("flex flex-1 items-center gap-[calc(2*var(--tv-vw,1vw))] rounded-3xl bg-surface p-[calc(2*var(--tv-vw,1vw))] text-text-main", top && !preview && "animate-[pulse_1.2s_ease-in-out_3]")}>
            {top ? (
              <>
                <div className="flex aspect-square h-full max-h-[calc(34*var(--tv-vh,1vh))] flex-col items-center justify-center rounded-2xl bg-primary px-[calc(1.5*var(--tv-vw,1vw))] text-primary-foreground">
                  <span className="text-[clamp(14px,calc(1*var(--tv-vw,1vw)),22px)] uppercase tracking-widest opacity-80">Turno</span>
                  <span className="num text-[clamp(96px,calc(11*var(--tv-vw,1vw)),220px)] font-bold leading-none">#{top.ticket_no}</span>
                </div>
                <div className="flex flex-col gap-[calc(1*var(--tv-vh,1vh))]">
                  <span className="rounded-full bg-info-bg px-4 py-1 text-[clamp(14px,calc(1*var(--tv-vw,1vw)),22px)] text-on-info-bg self-start">Pasá</span>
                  <p className="font-display text-[clamp(40px,calc(4.5*var(--tv-vw,1vw)),96px)] font-bold uppercase leading-none">{top.name}</p>
                  <p className="font-display text-[clamp(28px,calc(2.6*var(--tv-vw,1vw)),56px)] font-bold uppercase text-primary">
                    {top.chair ?? "Al sillón"}{top.staff ? ` · Con ${top.staff}` : ""}
                  </p>
                </div>
              </>
            ) : (
              <p className="w-full text-center font-display text-[clamp(28px,calc(3*var(--tv-vw,1vw)),64px)] uppercase text-text-muted">Enseguida llamamos al próximo</p>
            )}
          </section>
          {s.calling.length > 1 || s.in_service.length > 0 ? (
            <>
              <h3 className="text-[clamp(14px,calc(1.1*var(--tv-vw,1vw)),24px)] uppercase tracking-wider text-on-blue-muted">En atención ahora</h3>
              <div className={cn("grid gap-[calc(1*var(--tv-vw,1vw))]", preview ? "grid-cols-3" : "grid-cols-2 xl:grid-cols-3")}>
                {[...s.calling.slice(1), ...s.in_service].map((p) => (
                  <div key={p.ticket_no} className="flex items-center gap-[calc(1*var(--tv-vw,1vw))] rounded-2xl bg-surface p-[calc(1*var(--tv-vw,1vw))] text-text-main">
                    <span className="num text-[clamp(32px,calc(3*var(--tv-vw,1vw)),64px)] font-bold">#{p.ticket_no}</span>
                    <span className="flex flex-col">
                      <span className="font-display text-[clamp(18px,calc(1.4*var(--tv-vw,1vw)),30px)] font-bold uppercase">{p.chair ?? ""}{p.staff ? ` · ${p.staff}` : ""}</span>
                      <span className="text-[clamp(14px,calc(1*var(--tv-vw,1vw)),22px)] text-text-muted">{p.name}</span>
                    </span>
                  </div>
                ))}
              </div>
            </>
          ) : null}
        </div>

        <div className="flex flex-col gap-[calc(2*var(--tv-vh,1vh))]">
          <section aria-label="Próximos en fila" className="flex flex-1 flex-col gap-[calc(1.5*var(--tv-vh,1vh))] rounded-3xl bg-surface p-[calc(1.5*var(--tv-vw,1vw))] text-text-main">
            <div className="flex items-center justify-between border-b border-border-subtle pb-[calc(1*var(--tv-vh,1vh))]">
              <h2 className="font-display text-[clamp(22px,calc(1.8*var(--tv-vw,1vw)),40px)] font-bold uppercase text-primary">Próximos en fila</h2>
              <span className="rounded-full bg-surface-tint px-4 py-1 text-[clamp(14px,calc(1*var(--tv-vw,1vw)),22px)] text-primary">{s.waiting_count} esperando</span>
            </div>
            {s.next.length === 0 ? (
              <p className="py-[calc(4*var(--tv-vh,1vh))] text-center text-[clamp(18px,calc(1.4*var(--tv-vw,1vw)),30px)] text-text-muted">No hay nadie esperando</p>
            ) : (
              <ol className="flex flex-col divide-y divide-border-subtle">
                {s.next.map((n, i) => (
                  <li key={n.ticket_no} className="flex items-center gap-[calc(1*var(--tv-vw,1vw))] py-[calc(1.2*var(--tv-vh,1vh))]">
                    <span className={cn("num rounded-xl px-3 text-[clamp(26px,calc(2.2*var(--tv-vw,1vw)),48px)] font-bold", i === 0 ? "bg-primary text-primary-foreground" : "bg-surface-tint")}>#{n.ticket_no}</span>
                    <span className="flex flex-1 flex-col">
                      <span className="font-display text-[clamp(22px,calc(1.8*var(--tv-vw,1vw)),40px)] font-bold">{n.name}</span>
                      <span className="text-[clamp(12px,calc(0.9*var(--tv-vw,1vw)),20px)] text-text-muted">{i + 1}º en fila · {n.staff ? `Con ${n.staff}` : "Cualquiera"}</span>
                    </span>
                    <span className="rounded-full bg-surface-tint px-3 py-1 text-[clamp(12px,calc(0.9*var(--tv-vw,1vw)),20px)]">{formatWait(n.wait_min)}</span>
                  </li>
                ))}
              </ol>
            )}
          </section>
          {qrSvg && s.qr_enabled ? (
            <section aria-label="Sacá tu número con el celular" className="flex items-center gap-[calc(1.5*var(--tv-vw,1vw))] rounded-3xl bg-surface p-[calc(1.5*var(--tv-vw,1vw))] text-text-main">
              <div className="w-[clamp(120px,calc(9*var(--tv-vw,1vw)),200px)] shrink-0 rounded-xl border-4 border-primary p-1" dangerouslySetInnerHTML={{ __html: qrSvg }} />
              <div className="flex flex-col gap-1">
                <span className="self-start rounded-full bg-info-bg px-3 py-1 text-[clamp(12px,calc(0.9*var(--tv-vw,1vw)),20px)] text-on-info-bg">Sin fila física</span>
                <p className="font-display text-[clamp(22px,calc(1.8*var(--tv-vw,1vw)),40px)] font-bold uppercase">Escaneá con tu celular</p>
                <p className="text-[clamp(14px,calc(1*var(--tv-vw,1vw)),22px)] text-text-muted">Poné tu nombre y mirá qué número te toca.</p>
                <p className="text-[clamp(14px,calc(1*var(--tv-vw,1vw)),22px)] text-primary">{publicUrl.replace(/^https?:\/\//, "")}</p>
              </div>
            </section>
          ) : null}
        </div>
      </div>
      {disconnected ? <p className="text-center text-label-sm text-on-blue-muted">Sin conexión: reintentando…</p> : null}
    </div>
  );
}
