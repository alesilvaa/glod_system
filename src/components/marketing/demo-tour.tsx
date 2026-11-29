"use client";

import { createContext, useContext, useState, type ReactNode } from "react";

export type DemoStep = 0 | 1 | 2 | 3 | 4;

export const VISIT = { no: 18, name: "Carlos", barber: "Diego", chair: "Sillón 2", service: "Corte clásico", price: 50_000 } as const;
export const BASE_PAYMENTS = { cash: 420_000, transfer: 240_000, card: 120_000 };
const BEFORE = BASE_PAYMENTS.cash + BASE_PAYMENTS.transfer + BASE_PAYMENTS.card;
const EARLY_QUEUE = [
  { ticket_no: 16, name: "Nicolás", staff: "Marcos", wait_min: 5 },
  { ticket_no: 17, name: "Ana", staff: null, wait_min: 10 },
];
const LATE_QUEUE = [
  { ticket_no: 19, name: "Lucía", staff: null, wait_min: 10 },
  { ticket_no: 20, name: "Pablo", staff: null, wait_min: 20 },
];

export function demoSnapshot(step: DemoStep) {
  const posted = step === 4 ? VISIT.price : 0;
  const waiting = step === 1
    ? [...EARLY_QUEUE, { ticket_no: VISIT.no, name: VISIT.name, staff: VISIT.barber, wait_min: 15 }]
    : step === 0 ? EARLY_QUEUE : LATE_QUEUE;
  return {
    waiting, posted, total: BEFORE + posted, cash: BASE_PAYMENTS.cash + posted,
    services: 14 + Number(step >= 3), diegoServices: 4 + Number(step >= 3),
  };
}

const TourContext = createContext<{ step: DemoStep; setStep: (step: DemoStep) => void } | null>(null);

export function DemoTourProvider({ children }: { children: ReactNode }) {
  const [step, setStep] = useState<DemoStep>(0);
  return <TourContext.Provider value={{ step, setStep }}>{children}</TourContext.Provider>;
}

export function useDemoTour() {
  const tour = useContext(TourContext);
  if (!tour) throw new Error("Falta DemoTourProvider");
  return tour;
}
