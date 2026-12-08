import { formatGs } from "@/lib/money";
import { cn } from "@/lib/utils";
import type { PlanInfo } from "@/modules/platform/billing/queries";
import { Cta, SectionTag } from "./cta";
import { CountUp, Reveal, TitleReveal } from "./motion";
import { SnapCarousel } from "./snap-carousel";

/** Agregados (todavía no están en la base: docs/data-model.md §Planes). */
export const ADDONS = "Agenda con hora Gs. 45.000/mes · Sucursal extra Gs. 85.000/mes · Avisos por WhatsApp.";

/** En la portada, nombres cortos («Pro Completo» → «Pro»). */
const shortName = (name: string) => name.replace(/ Completo$/, "");

function planLines(p: PlanInfo, plans: PlanInfo[]): string[] {
  const branches = p.maxBranches === null ? "Sucursales sin límite" : p.maxBranches === 1 ? "1 sucursal" : `Hasta ${p.maxBranches} sucursales`;
  const staff = p.maxStaff === null ? "Barberos sin límite" : `Hasta ${p.maxStaff} barberos`;
  // Lo que suma respecto del plan anterior (la fuente es plan_modules).
  const idx = plans.indexOf(p);
  const prev = idx > 0 ? new Set(plans[idx - 1].extras.map((e) => e.code)) : null;
  const added = p.extras.filter((e) => !prev?.has(e.code));
  let extra: string;
  if (p.extras.length === 0) extra = "Reportes del día";
  else if (prev && prev.size > 0 && added.length <= 1) extra = `Todo lo del ${shortName(plans[idx - 1].name)}`;
  else extra = summarize(p.extras.map((e) => e.code));
  return [branches, staff, extra];
}

/** «Comisiones, stock, metas y reportes» a partir de los códigos de plan_modules. */
function summarize(codes: string[]): string {
  const names: Record<string, string> = { commissions: "comisiones", inventory: "stock", goals: "metas", reports_advanced: "reportes" };
  const list = Object.keys(names).filter((c) => codes.includes(c)).map((c) => names[c]);
  if (list.length === 0) return "Funciones extra";
  const text = list.length === 1 ? list[0] : `${list.slice(0, -1).join(", ")} y ${list.at(-1)}`;
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** #05 Precios. Se leen de la tabla plans en el servidor (igual que /planes); funciona sin JavaScript. */
export function Pricing({ plans, headingLevel = 2 }: { plans: PlanInfo[]; headingLevel?: 1 | 2 }) {
  const Title = headingLevel === 1 ? "h1" : null;
  return (
    <section id="precios" className="gl-sec" aria-labelledby="precios-title">
      <div className="gl-wrap flex flex-col gap-8">
        <div className="flex flex-col gap-4">
          <SectionTag n="05">Precios</SectionTag>
          {Title ? (
            <h1 id="precios-title" className="gl-h2 d">Elegí tu plan. Los primeros 10 días son gratis.</h1>
          ) : (
            <TitleReveal id="precios-title" className="gl-h2 d" text="Elegí tu plan. Los primeros 10 días son gratis." />
          )}
          <p className="gl-body">Todos incluyen fila, QR, tele, cobro y caja. Cambian las sucursales, los barberos y las funciones.</p>
        </div>
        <SnapCarousel className="c3" label="Planes" labels={plans.map((p) => `plan ${shortName(p.name)}`)}>
          {plans.map((p, i) => {
            const featured = p.code === "pro";
            return (
              <Reveal as="article" key={p.code} index={i} className={cn("gl-ticket gl-plan w-full", featured && "featured")}>
                  {featured ? <span className="gl-badge bg-accent-pole">El más elegido</span> : null}
                  <h3 className="d">{shortName(p.name)}</h3>
                  <p data-testid={`precio-${p.code}`}>
                    <span className="text-[18px] font-semibold">Gs.</span>{" "}
                    <CountUp value={p.priceGs} className="gl-price d" format="thousands" duration={0.8} />
                    <span className={cn("text-[15px]", featured ? "text-on-blue-muted" : "text-text-muted")}> /mes</span>
                  </p>
                  {featured ? (
                    <p className="text-[15px] font-semibold text-[#7DD3FC]">Menos de {formatGs(Math.ceil(p.priceGs / 30 / 1000) * 1000)} por día</p>
                  ) : null}
                  <div className={featured ? "border-t-2 border-dashed border-app-border" : "gl-perf"} />
                  <ul>{planLines(p, plans).map((l) => <li key={l}>{l}</li>)}</ul>
                  <Cta variant={featured ? "primary" : "ghost-light"}>Empezá la prueba</Cta>
              </Reveal>
            );
          })}
        </SnapCarousel>
        <p className="text-[15px] leading-[1.6] text-text-muted">Agregados: {ADDONS}</p>
      </div>
    </section>
  );
}
