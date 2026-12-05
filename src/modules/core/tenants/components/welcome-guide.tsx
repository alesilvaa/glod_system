import { MaskReveal } from "@/components/motion/primitives";

const MOMENTS = [
  {
    num: "01",
    title: "Llega un cliente y saca número",
    text: "Lo das vos con «Dar número», o lo saca él con el QR de la puerta. En su celular ve cuántos tiene adelante.",
    where: "Fila → Dar número",
  },
  {
    num: "02",
    title: "El barbero lo llama y lo atiende",
    text: "Tocás «Llamar» y en la TV de la sala aparece su nombre. Cuando termina, el turno pasa a cobrar.",
    where: "Fila → Llamar",
  },
  {
    num: "03",
    title: "Cobrás y al final cerrás la caja",
    text: "Efectivo, transferencia o tarjeta. A la noche ves cuánto entró y cuánto hizo cada barbero.",
    where: "Cobro y Caja",
  },
] as const;

/** Cómo es un día con Glød, en tres momentos (último paso del registro). */
export function WelcomeGuide() {
  return (
    <ol aria-label="Cómo es un día con Glød" className="grid gap-3 md:grid-cols-3">
      {MOMENTS.map((m, i) => (
        <li key={m.title} className="flex">
          <MaskReveal
            delay={0.05 + i * 0.06}
            y={8}
            className="flex w-full flex-col gap-2 rounded-xl border border-border-subtle bg-[#f5f7fb] p-4"
          >
            <span aria-hidden className="num text-headline-md font-bold text-primary">
              {m.num}
            </span>
            <h2 className="text-body-lg font-semibold text-text-main">
              <span className="sr-only">{i + 1}. </span>
              {m.title}
            </h2>
            <p className="text-label-lg leading-relaxed text-text-muted md:text-body-md">{m.text}</p>
            <p className="mt-auto pt-2 text-label-sm font-semibold uppercase tracking-wider text-primary">{m.where}</p>
          </MaskReveal>
        </li>
      ))}
    </ol>
  );
}
