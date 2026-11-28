import type { NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getContext } from "@/modules/core/tenants/context";
import { PERIODS, type PeriodParam } from "@/modules/core/reports/types";

/** CSV de ventas del período (separador ";" y BOM para que Excel en español lo abra bien). */
export async function GET(request: NextRequest) {
  const ctx = await getContext();
  if (!ctx) return new Response("Iniciá sesión y elegí una sucursal.", { status: 401 });
  if (ctx.role !== "owner" && ctx.role !== "manager") return new Response("No tenés permiso.", { status: 403 });

  const p = request.nextUrl.searchParams.get("periodo");
  const period: PeriodParam = p && p in PERIODS ? (p as PeriodParam) : "dia";
  const all = request.nextUrl.searchParams.get("alcance") === "todas";

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("export_sales", {
    _org: ctx.org.id, _branch: (all ? null : ctx.branch.id) as string, _period: PERIODS[period],
  });
  if (error) return new Response(error.code === "42501" ? error.message : "No pudimos exportar.", { status: error.code === "42501" ? 403 : 500 });

  const header = ["Fecha", "Hora", "Sucursal", "Turno", "Estado", "Ítems", "Barberos", "Efectivo", "Transferencia", "QR", "Tarjeta", "Total"];
  const cell = (v: unknown) => {
    const s = v === null || v === undefined ? "" : String(v);
    return /[";\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const lines = (data ?? []).map((r) =>
    [r.fecha.split("-").reverse().join("/"), r.hora, r.sucursal, r.turno, r.estado, r.items, r.barberos,
     r.efectivo, r.transferencia, r.qr, r.tarjeta, r.total].map(cell).join(";"),
  );
  const csv = "﻿" + [header.join(";"), ...lines].join("\r\n") + "\r\n";
  const stamp = new Date().toISOString().slice(0, 10);
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="glod-ventas-${period}-${stamp}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
