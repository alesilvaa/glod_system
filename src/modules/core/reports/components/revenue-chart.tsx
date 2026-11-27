"use client";

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { formatGs } from "@/lib/money";

const WEEKDAY = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];

/** "1.45M", "890k" para el eje (los montos exactos van en el tooltip). */
function compactGs(n: number) {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(n >= 10_000_000 ? 0 : 1).replace(".0", "")}M`;
  if (n >= 1_000) return `${Math.round(n / 1_000)}k`;
  return String(n);
}

/** Ingresos por día: una sola serie (sin leyenda), barras finas, tooltip con el monto exacto. */
export function RevenueChart({ data, today }: { data: { day: string; revenue_gs: number }[]; today: string }) {
  const rows = data.map((d) => {
    const date = new Date(`${d.day}T12:00:00`);
    const label = d.day === today ? "Hoy" : data.length > 7 ? String(date.getDate()) : WEEKDAY[date.getDay()];
    return { ...d, label, full: `${WEEKDAY[date.getDay()]} ${d.day.slice(8, 10)}/${d.day.slice(5, 7)}` };
  });

  return (
    <div className="h-64 w-full" role="img" aria-label="Ingresos por día">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={rows} margin={{ top: 8, right: 4, bottom: 0, left: 0 }} barCategoryGap={data.length > 7 ? 2 : "28%"}>
          <CartesianGrid vertical={false} stroke="var(--color-border-subtle)" />
          <XAxis dataKey="label" tickLine={false} axisLine={false} interval={data.length > 15 ? 2 : 0}
            tick={{ fill: "var(--color-text-muted)", fontSize: 12 }} />
          <YAxis tickFormatter={compactGs} tickLine={false} axisLine={false} width={44}
            tick={{ fill: "var(--color-text-muted)", fontSize: 12 }} />
          <Tooltip
            cursor={{ fill: "var(--color-surface-tint)" }}
            formatter={(v) => [formatGs(Number(v)), "Ingresos"]}
            labelFormatter={(_, payload) => payload?.[0]?.payload?.full ?? ""}
            contentStyle={{ borderRadius: 12, borderColor: "var(--color-border-subtle)", fontSize: 14 }}
          />
          <Bar dataKey="revenue_gs" fill="var(--color-primary)" radius={[4, 4, 0, 0]} maxBarSize={40} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
