"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

const TICKETS = [
  { no: 7, name: "Carlos", staff: "Marcos", chair: "Sillón 2" },
  { no: 12, name: "Julio", staff: "Diego", chair: "Sillón 1" },
  { no: 3, name: "Matías", staff: "Leo", chair: "Sillón 3" },
];

/** Ticket de turno animado del hero — simula el momento "¡Te toca!" */
export function HeroTicket() {
  const [index, setIndex] = useState(0);
  const [pulse, setPulse] = useState(true);
  const ticket = TICKETS[index];

  useEffect(() => {
    const id = setInterval(() => {
      setPulse(false);
      setTimeout(() => {
        setIndex((i) => (i + 1) % TICKETS.length);
        setPulse(true);
      }, 300);
    }, 4000);
    return () => clearInterval(id);
  }, []);

  return (
    <div
      className={cn(
        "relative flex w-[260px] flex-col gap-4 rounded-2xl bg-surface p-7 text-text-main shadow-2xl shadow-black/25 transition-all duration-300 sm:w-[300px]",
        pulse && "animate-[pulse_1.2s_ease-in-out_3]",
      )}
    >
      {/* Badge ¡Te toca! */}
      <span className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-primary px-4 py-1 text-label-sm font-semibold text-primary-foreground">
        ¡Te toca!
      </span>

      <p className="text-center text-label-sm uppercase tracking-widest text-text-muted">Turno</p>
      <p className="num text-center text-[96px] leading-none font-bold text-primary sm:text-[112px]">
        #{ticket.no.toString().padStart(2, "0")}
      </p>

      <div className="border-t border-border-subtle pt-3">
        <p className="text-center font-display text-headline-md uppercase">{ticket.name}</p>
        <p className="text-center text-label-lg text-text-muted">
          {ticket.chair} · Con {ticket.staff}
        </p>
      </div>

      <p className="text-center text-label-sm text-text-muted">Barbería Clásica · Asunción</p>
    </div>
  );
}
