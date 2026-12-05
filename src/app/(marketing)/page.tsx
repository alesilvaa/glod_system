import type { Metadata } from "next";
import Link from "next/link";
import { Play, ArrowUpRight } from "lucide-react";
import { CtaClose } from "@/components/marketing/cta-close";
import { FaqAccordion } from "@/components/marketing/faq-accordion";
import { ManageopyCredit } from "@/components/marketing/manageopy-credit";
import { OperationsPreview } from "@/components/marketing/operations-preview";
import { PerspectiveCards } from "@/components/marketing/perspective-cards";
import { DemoSection } from "@/components/marketing/demo-section";
import { DemoTourProvider } from "@/components/marketing/demo-tour";
import { TourRecording } from "@/components/marketing/tour-recording";
import { ShopFit } from "@/components/marketing/shop-fit";
import { WaitingProblems } from "@/components/marketing/waiting-problems";
import { MaskReveal } from "@/components/motion/primitives";
import { qrSvg } from "@/lib/qr";

const title = "GLØD | Software de gestión para barberías";
const description = "Administrá servicios, barberos, turnos, caja y reportes desde GLØD. Tus clientes sacan número por QR y siguen su turno en el celular o la TV del local.";

export const metadata: Metadata = {
  title: { absolute: title },
  description,
  publisher: "Manageopy",
  openGraph: { title, description, type: "website", siteName: "GLØD", locale: "es_PY" },
};

const QUESTIONS = [
  {
    question: "¿Qué puedo gestionar desde GLØD?",
    answer: "Podés administrar servicios y precios, organizar a tus barberos, llevar la fila por orden de llegada, registrar cobros, cerrar caja y revisar el reporte del día. Los planes superiores suman herramientas como stock, comisiones y reportes avanzados.",
  },
  {
    question: "¿Mis clientes necesitan una app?",
    answer: "El QR abre una página en el navegador. El cliente pone su nombre, saca un número y puede dejar la página abierta para seguir su turno.",
  },
  {
    question: "¿Cómo muestro los turnos en la TV?",
    answer: "Abrí el enlace de los turnos en la TV si tiene un navegador compatible. También podés conectar una computadora a la pantalla y abrirlo desde ahí.",
  },
  {
    question: "¿Qué pasa cuando terminan los 10 días?",
    answer: "La prueba es gratis y no genera cobros automáticos. Si querés seguir operando con GLØD, podés elegir y activar un plan.",
  },
];

const demoUrl = "https://glod.manageopy.com/#como-funciona";

export default async function HomePage() {
  const demoQr = await qrSvg(demoUrl);
  return (
    <DemoTourProvider>
      <main id="contenido" tabIndex={-1} className="scroll-mt-20">
        <section className="glod-hero" aria-labelledby="hero-title">
          <div className="glod-hero-grid" aria-hidden="true" />
          <div className="glod-hero-inner glod-container">
            <div className="glod-hero-copy">
              <MaskReveal delay={0} y={8}>
                <p className="glod-eyebrow"><span aria-hidden /> Software de gestión para barberías</p>
              </MaskReveal>
              <MaskReveal delay={0.05} y={10}>
                <h1 id="hero-title">
                  Del «¿quién sigue?» <span>al cierre de caja.</span>
                </h1>
              </MaskReveal>
              <MaskReveal delay={0.1} y={10}>
                <p className="glod-hero-description">
                  Tus clientes sacan número en el mostrador o por QR y ven cuándo les toca. Vos sabés quién está atendiendo, qué servicio hizo y cuánto cobraste hoy.
                </p>
              </MaskReveal>
              <MaskReveal delay={0.15} y={8}>
                <div className="glod-actions">
                  <Link href="/empezar" className="glod-button glod-button-primary">Probá gratis 10 días <ArrowUpRight aria-hidden /></Link>
                  <a href="#como-funciona" className="glod-button glod-button-text"><Play aria-hidden /> Ver un turno en acción</a>
                </div>
              </MaskReveal>
              <MaskReveal delay={0.2} y={6}>
                <div className="glod-hero-meta">
                  <p className="glod-trial-note">Sin tarjeta ni cobros automáticos</p>
                  <ManageopyCredit />
                </div>
              </MaskReveal>
            </div>
            <MaskReveal delay={0.1} y={14} className="min-w-0">
              <OperationsPreview />
            </MaskReveal>
          </div>
        </section>

        <WaitingProblems />
        <DemoSection qrSvg={demoQr} publicUrl={demoUrl} />
        <PerspectiveCards />
        <ShopFit qrSvg={demoQr} />
        <TourRecording />

        <section className="glod-faq glod-container" aria-labelledby="faq-title">
          <div>
            <p className="glod-eyebrow"><span aria-hidden /> Preguntas frecuentes</p>
            <h2 id="faq-title">Preguntas frecuentes</h2>
            <p className="glod-faq-lead">Todo pensado para empezar a usarlo hoy mismo desde el navegador, sin instalar nada.</p>
          </div>
          <FaqAccordion items={QUESTIONS} />
        </section>
        <CtaClose />
      </main>
    </DemoTourProvider>
  );
}
