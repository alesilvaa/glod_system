const STATS = [
  { number: "2", label: "toques para cobrar" },
  { number: "15s", label: "dar número con QR" },
  { number: "0", label: "cuadernos" },
  { number: "3 min", label: "para arrancar" },
  { number: "Gs. 99k", label: "por mes el inicial" },
  { number: "100%", label: "de tu plata en la caja" },
];

/** Bloque 4: Números que importan. */
export function StatsBlock() {
  return (
    <section className="mx-auto w-full max-w-[1200px] px-4 py-16 lg:px-10 lg:py-24">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
        {STATS.map((s) => (
          <div key={s.label} className="flex flex-col items-center gap-2 rounded-2xl bg-surface p-6 text-center text-text-main">
            <span className="num text-display-kpi font-bold text-primary lg:text-[56px] lg:leading-[62px]">{s.number}</span>
            <span className="text-body-md text-text-muted">{s.label}</span>
          </div>
        ))}
      </div>
    </section>
  );
}
