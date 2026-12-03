import { z } from "zod";

export const setupStepsSchema = z.object({ staff: z.boolean(), visit: z.boolean(), cash: z.boolean(), sale: z.boolean(), qr: z.boolean() });
export type SetupSteps = z.infer<typeof setupStepsSchema>;

/** Los primeros pasos de un negocio nuevo, en el orden en que se hacen. */
export const SETUP_STEPS: { key: keyof SetupSteps; title: string; hint: string; href: string; cta: string }[] = [
  { key: "staff", title: "Cargá tus barberos", hint: "Cada uno con su sillón.", href: "/panel/catalogo", cta: "Ir al catálogo" },
  { key: "visit", title: "Dá tu primer número", hint: "En la Fila, tocá «Nuevo cliente».", href: "/mostrador", cta: "Ir a la fila" },
  { key: "cash", title: "Abrí la caja", hint: "Hace falta para cobrar. Ponés el efectivo con el que arrancás.", href: "/mostrador/caja", cta: "Abrir la caja" },
  { key: "sale", title: "Cobrá tu primer servicio", hint: "Cuando el barbero termina, el turno aparece en Cobro.", href: "/mostrador/cobro", cta: "Ir a cobro" },
  { key: "qr", title: "Poné el cartel QR en la puerta", hint: "Tus clientes sacan número desde el celular, sin hacer fila.", href: "/panel/qr", cta: "Imprimir el cartel" },
];

export function nextStep(steps: SetupSteps) {
  return SETUP_STEPS.find((s) => !steps[s.key]) ?? null;
}
