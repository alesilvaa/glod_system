import { HandCoins, Megaphone, Ticket, type LucideIcon } from "lucide-react";

const MOMENTS: { icon: LucideIcon; title: string; text: string; where: string }[] = [
  {
    icon: Ticket,
    title: "Llega un cliente y saca número",
    text: "Lo das vos con «Dar número», o lo saca él con el QR de la puerta. En su celular ve cuántos tiene adelante.",
    where: "Fila → Dar número",
  },
  {
    icon: Megaphone,
    title: "El barbero lo llama y lo atiende",
    text: "Tocás «Llamar» y en la TV de la sala aparece su nombre. Cuando termina, el turno pasa a cobrar.",
    where: "Fila → Llamar",
  },
  {
    icon: HandCoins,
    title: "Cobrás y al final cerrás la caja",
    text: "Efectivo, transferencia o tarjeta. A la noche ves cuánto entró y cuánto hizo cada barbero.",
    where: "Cobro y Caja",
  },
];

/** Cómo es un día con Glød, en tres momentos (último paso del registro). */
export function WelcomeGuide() {
  return (
    <ol aria-label="Cómo es un día con Glød" className="grid gap-3 md:grid-cols-3">
      {MOMENTS.map((m, i) => (
        <li key={m.title} className="flex gap-3 rounded-2xl bg-surface-tint p-4 md:flex-col">
          <span aria-hidden className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
            <m.icon className="size-5" strokeWidth={1.75} />
          </span>
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <h2 className="text-body-lg font-semibold"><span className="text-text-muted">{i + 1}.</span> {m.title}</h2>
            <p className="text-label-lg text-text-muted md:text-body-md">{m.text}</p>
            <p className="mt-auto pt-1 text-label-sm uppercase tracking-wider text-primary">{m.where}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}
