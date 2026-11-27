/** Fechas y horas del negocio. Zona por defecto America/Asuncion, hora 24 h, fecha dd/mm. */
export const DEFAULT_TIMEZONE = "America/Asuncion";

function parts(date: Date, timeZone: string, opts: Intl.DateTimeFormatOptions) {
  const out: Record<string, string> = {};
  for (const p of new Intl.DateTimeFormat("es-PY", { timeZone, ...opts }).formatToParts(date)) {
    out[p.type] = p.value;
  }
  return out;
}

/** "14:20" */
export function formatTime(date: Date | string, timeZone = DEFAULT_TIMEZONE): string {
  const p = parts(new Date(date), timeZone, { hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
  return `${p.hour}:${p.minute}`;
}

/** "25/11" */
export function formatDayMonth(date: Date | string, timeZone = DEFAULT_TIMEZONE): string {
  const p = parts(new Date(date), timeZone, { day: "2-digit", month: "2-digit" });
  return `${p.day}/${p.month}`;
}

/** "25/11/2026" */
export function formatDate(date: Date | string, timeZone = DEFAULT_TIMEZONE): string {
  const p = parts(new Date(date), timeZone, { day: "2-digit", month: "2-digit", year: "numeric" });
  return `${p.day}/${p.month}/${p.year}`;
}

/** Día de servicio (YYYY-MM-DD) en la zona del negocio; la numeración de turnos reinicia por este valor. */
export function serviceDate(date: Date | string = new Date(), timeZone = DEFAULT_TIMEZONE): string {
  const p = parts(new Date(date), timeZone, { year: "numeric", month: "2-digit", day: "2-digit" });
  return `${p.year}-${p.month}-${p.day}`;
}

/** Espera estimada como texto aproximado: 23 → "aprox. 25 min", 70 → "aprox. 1 h 10 min". */
export function formatWait(minutes: number): string {
  if (minutes <= 0) return "Ya te toca";
  const rounded = Math.max(5, Math.round(minutes / 5) * 5);
  if (rounded < 60) return `aprox. ${rounded} min`;
  const h = Math.floor(rounded / 60);
  const m = rounded % 60;
  return m ? `aprox. ${h} h ${m} min` : `aprox. ${h} h`;
}
