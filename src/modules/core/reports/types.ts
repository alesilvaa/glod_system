import { z } from "zod";

export const PERIODS = { dia: "day", semana: "week", mes: "month" } as const;
export type PeriodParam = keyof typeof PERIODS;
export type Period = (typeof PERIODS)[PeriodParam];

export const reportSchema = z.object({
  from: z.string(),
  to: z.string(),
  period: z.enum(["day", "week", "month"]),
  revenue_gs: z.number(),
  prev_revenue_gs: z.number(),
  sales_count: z.number(),
  services_count: z.number(),
  services_gs: z.number(),
  products_count: z.number(),
  products_gs: z.number(),
  avg_wait_min: z.number().nullable(),
  waiting_now: z.number(),
  daily: z.array(z.object({ day: z.string(), revenue_gs: z.number() })),
  branch_goal_gs: z.number().nullable(),
  by_staff: z.array(z.object({
    staff_id: z.string(),
    name: z.string(),
    photo_url: z.string().nullable(),
    services_count: z.number(),
    revenue_gs: z.number(),
    goal_gs: z.number().nullable(),
  })),
});
export type Report = z.infer<typeof reportSchema>;

/** Variación porcentual redondeada; null si no hay base para comparar. */
export function deltaPct(current: number, previous: number): number | null {
  if (previous <= 0) return null;
  return Math.round(((current - previous) / previous) * 100);
}

export function pct(value: number, of: number | null): number | null {
  if (!of || of <= 0) return null;
  return Math.round((value / of) * 100);
}
