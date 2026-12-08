import { Cta } from "./cta";
import { CountUp, Reveal, TitleReveal } from "./motion";

/** Cierre. La barra fija del celular se oculta al llegar acá (data-gl-close). */
export function Closing() {
  return (
    <section className="gl-close gl-blue" aria-labelledby="cierre-title" data-gl-close="">
      <div className="gl-close-n d" aria-hidden="true">#<CountUp value={18} format="pad2" /></div>
      <div className="gl-wrap relative flex flex-col items-center gap-5 text-center">
        <TitleReveal id="cierre-title" className="gl-h2 d max-w-[14em]" text="Atendé tus primeros turnos con Glød" />
        <Reveal><Cta>Crear cuenta gratis</Cta></Reveal>
        <p className="text-[15px] text-on-blue-muted">10 días gratis · Sin tarjeta · Sin cobros automáticos</p>
      </div>
    </section>
  );
}
