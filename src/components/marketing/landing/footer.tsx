import { cacheLife } from "next/cache";
import Link from "next/link";
import { ArrowUpRight, MessageCircle } from "lucide-react";
import { SUPPORT, supportWhatsAppUrl } from "@/config/contact";

async function Year() {
  "use cache";
  cacheLife("days");
  return <>{new Date().getFullYear()}</>;
}

export function LandingFooter() {
  return (
    <footer className="gl-footer">
      <div className="gl-wrap flex flex-wrap justify-between gap-x-12 gap-y-6">
        <div className="flex flex-col gap-1">
          <span className="d gl-wordmark text-[32px] text-white">Glød</span>
          <a href="https://www.manageopy.com/">Un producto de Manageopy <ArrowUpRight aria-hidden className="size-4" /></a>
        </div>
        <nav aria-label="Pie" className="flex flex-wrap gap-x-6">
          <Link href="/#como">Cómo funciona</Link>
          <Link href="/#precios">Precios</Link>
          <Link href="/#preguntas">Preguntas</Link>
          <Link href="/ingresar">Ingresar</Link>
          <a href={supportWhatsAppUrl("Hola, quiero saber más de Glød.")} target="_blank" rel="noopener noreferrer">
            <MessageCircle aria-hidden className="size-4" />WhatsApp {SUPPORT.whatsappLabel}
          </a>
        </nav>
        <p className="w-full text-[14px] text-slate-400">© <Year /> Manageopy · Asunción, Paraguay</p>
      </div>
    </footer>
  );
}
