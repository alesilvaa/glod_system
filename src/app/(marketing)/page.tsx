import type { Metadata } from "next";
import Link from "next/link";
import { ArrowDown, ArrowRight, ArrowUpRight, ChevronDown } from "lucide-react";
import { CtaClose } from "@/components/marketing/cta-close";
import { HeroTicket } from "@/components/marketing/hero-ticket";
import { PerspectiveCards } from "@/components/marketing/perspective-cards";
import { QrFlowShowcase } from "@/components/marketing/qr-flow-showcase";

const title = "Glød | Turnos por orden de llegada para barberías";
const description = "Tus clientes sacan número con un QR, siguen la espera desde su celular y ven el llamado en la pantalla del local. Registrá los cobros y cerrá caja con Glød.";

export const metadata: Metadata = {
  title: { absolute: title },
  description,
  publisher: "Manageopy",
  openGraph: { title, description, type: "website", siteName: "Glød", locale: "es_PY" },
};

const QUESTIONS = [
  {
    question: "¿Mis clientes necesitan instalar algo?",
    answer: "El QR abre una página en el navegador. El cliente pone su nombre, saca su número y puede dejar la página abierta para ver cómo avanza su turno.",
  },
  {
    question: "¿Cómo muestro los turnos en la pantalla del local?",
    answer: "Abrí el enlace de la pantalla de turnos en la TV si tiene un navegador compatible. También podés conectar una computadora a la pantalla y abrir el enlace desde ahí.",
  },
  {
    question: "¿Y si un cliente no tiene su celular a mano?",
    answer: "Tu equipo puede asignarle un número desde el mostrador. El cliente puede seguir el llamado en la pantalla del local.",
  },
  {
    question: "¿Necesito una tarjeta para empezar?",
    answer: "Podés probar Glød durante 10 días sin cargar una tarjeta. Después podés elegir el plan que mejor se adapte a tu barbería.",
  },
];

export default function HomePage() {
  return (
    <main id="contenido" tabIndex={-1} className="scroll-mt-20">
      <section aria-labelledby="hero-title" className="bg-[radial-gradient(ellipse_at_76%_25%,#202c57,#101423_68%)]">
        <div className="mx-auto grid max-w-[1360px] items-center gap-7 px-5 pt-8 pb-12 sm:gap-9 sm:px-8 sm:pt-15 sm:pb-16 md:grid-cols-[1fr_1.06fr] lg:gap-12 lg:px-12 lg:pt-20 lg:pb-22 xl:gap-16">
          <div>
            <p className="mb-4 flex items-center gap-2.5 text-sm font-semibold text-[#c1ceff] sm:mb-6">
              <span aria-hidden className="h-px w-5 shrink-0 bg-[#91a5ff]" />
              Turnos por orden de llegada para barberías
            </p>
            <h1 id="hero-title" className="text-[clamp(2.25rem,9vw,2.5rem)] leading-[1.01] font-semibold tracking-[-0.065em] sm:text-[clamp(2.5rem,5.1vw,4.65rem)]">
              Tu cliente saca un número.{" "}
              <span className="block text-[#a2b4ff]">Vos llamás al siguiente.</span>
            </h1>
            <p className="mt-4 max-w-[50ch] text-base leading-[1.65] text-[#c6cfe8] sm:mt-6 lg:text-lg lg:leading-8">
              Escanea el QR al llegar, ve cuánto falta desde su celular y, cuando le toca, su número aparece en la pantalla del local. Desde Glød también podés registrar los cobros y cerrar tu caja.
            </p>
            <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 sm:mt-8 sm:gap-x-6">
              <Link href="/empezar" className="inline-flex min-h-13 items-center gap-2 rounded-full bg-[#3959eb] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#2d49cd] sm:px-6">
                Empezar gratis <ArrowUpRight aria-hidden className="size-4" />
              </Link>
              <a href="#como-funciona" className="inline-flex min-h-12 items-center gap-1.5 text-sm font-semibold text-white underline decoration-[#7788c7] underline-offset-5 hover:decoration-white">
                Ver cómo funciona <ArrowDown aria-hidden className="size-4" />
              </a>
            </div>
            <p className="mt-4 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs leading-6 text-[#bcc7e4] sm:text-sm">
              <span>10 días gratis, sin tarjeta</span>
              <span aria-hidden className="text-[#8d9ac6]">·</span>
              <a href="https://www.manageopy.com/" className="hover:text-white hover:underline hover:underline-offset-4">
                Un producto de <strong className="font-semibold text-white">Manageopy</strong>
              </a>
            </p>
          </div>
          <HeroTicket />
        </div>
      </section>

      <QrFlowShowcase />
      <PerspectiveCards />

      <section aria-labelledby="plans-title" className="border-y border-[#dfe5f7] bg-[#edf1ff] text-[#141a30]">
        <div className="mx-auto flex max-w-[1360px] flex-col items-start gap-5 px-5 py-10 sm:px-8 md:flex-row md:items-center md:justify-between lg:px-12">
          <div>
            <h2 id="plans-title" className="text-2xl leading-tight font-semibold tracking-tight sm:text-3xl">Planes para un local o varias sucursales</h2>
            <p className="mt-2 text-sm leading-6 text-[#48536e] sm:text-base">Compará qué incluye cada plan y cuántos barberos podés sumar.</p>
          </div>
          <Link href="/planes" className="inline-flex min-h-12 shrink-0 items-center gap-2 rounded-full border border-[#a5b5ed] px-5 text-sm font-semibold text-[#233c9a] transition-colors hover:bg-[#dbe4ff]">
            Ver planes y precios <ArrowRight aria-hidden className="size-4" />
          </Link>
        </div>
      </section>

      <section aria-labelledby="faq-title" className="bg-[#f6f7fc] text-[#141a30]">
        <div className="mx-auto grid max-w-[1360px] gap-6 px-5 py-14 sm:px-8 lg:grid-cols-[0.85fr_1.15fr] lg:gap-12 lg:px-12 lg:py-20">
          <h2 id="faq-title" className="text-[clamp(2rem,4vw,3.1rem)] leading-[1.05] font-semibold tracking-[-0.055em]">
            Preguntas frecuentes
          </h2>
          <div className="divide-y divide-[#dce2f3] border-y border-[#dce2f3]">
            {QUESTIONS.map(({ question, answer }) => (
              <details key={question} className="group">
                <summary className="flex min-h-13 cursor-pointer list-none items-center justify-between gap-4 py-4 text-base font-semibold focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[#2845b3] [&::-webkit-details-marker]:hidden">
                  {question}
                  <ChevronDown aria-hidden className="size-5 shrink-0 text-[#2845b3] group-open:rotate-180" />
                </summary>
                <p className="max-w-xl pb-5 text-sm leading-6 text-[#48536e] sm:text-base">{answer}</p>
              </details>
            ))}
          </div>
        </div>
      </section>
      <CtaClose />
    </main>
  );
}
