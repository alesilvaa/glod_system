import Link from "next/link";
import { ArrowUpRight } from "lucide-react";

export function CtaClose() {
  return (
    <section aria-labelledby="close-title" className="bg-[#101423] px-5 py-14 sm:px-8 lg:px-12 lg:py-20">
      <div className="mx-auto flex max-w-[1264px] flex-col items-start gap-6 rounded-3xl border border-[#434f87] bg-[radial-gradient(ellipse_at_92%_20%,#344b9e,#19244b_68%)] p-6 sm:p-10 lg:flex-row lg:items-center lg:justify-between lg:p-12">
        <div>
          <h2 id="close-title" className="text-[clamp(2rem,4vw,3.25rem)] leading-tight font-semibold tracking-[-0.055em]">
            Probá Glød en tu barbería
          </h2>
          <p className="mt-3 text-base leading-7 text-[#e0e7ff]">Configurá tu negocio, tu equipo y el QR de tu local. Tenés 10 días gratis, sin tarjeta.</p>
        </div>
        <Link
          href="/empezar"
          className="inline-flex min-h-13 shrink-0 items-center justify-center gap-2 rounded-full bg-white px-5 text-sm font-semibold text-[#1c2c70] transition-colors hover:bg-[#dfe6ff]"
        >
          Crear cuenta gratis <ArrowUpRight aria-hidden className="size-4" />
        </Link>
      </div>
    </section>
  );
}
