"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { serviceDate, shiftDay } from "@/lib/dates";

/** Elegir un día hasta hoy: flechas, calendario y "Hoy". */
export function DayPicker({ day, onChange }: { day: string; onChange: (day: string) => void }) {
  const today = serviceDate();
  const arrow = "text-on-app-bg hover:bg-app-bg-elevated";
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button variant="ghost" size="icon-touch" aria-label="Día anterior" className={arrow} onClick={() => onChange(shiftDay(day, -1))}><ChevronLeft /></Button>
      <input type="date" aria-label="Día" value={day} max={today}
        onChange={(e) => e.target.value && e.target.value <= today && onChange(e.target.value)}
        className="h-12 rounded-xl bg-surface px-3 text-body-md text-text-main" />
      <Button variant="ghost" size="icon-touch" aria-label="Día siguiente" className={arrow} disabled={day >= today} onClick={() => onChange(shiftDay(day, 1))}><ChevronRight /></Button>
      {day !== today ? <Button size="touch" variant="secondary" onClick={() => onChange(today)}>Hoy</Button> : null}
    </div>
  );
}
