import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { GlodMark } from "@/components/layout/glod-mark";

export function LandingFooter() {
  return (
    <footer className="border-t border-white/10 bg-[#101423] text-[#bcc7e4]">
      <div className="mx-auto flex max-w-[1360px] flex-col gap-7 px-5 py-9 sm:px-8 md:flex-row md:items-center md:justify-between lg:px-12">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
          <Link href="/" aria-label="Glød, inicio" className="text-white"><GlodMark /></Link>
          <a href="https://www.manageopy.com/" className="inline-flex items-center gap-1 border-white/15 text-sm hover:text-white sm:border-l sm:pl-5">
            Un producto de <strong className="font-semibold text-white">Manageopy</strong><ArrowUpRight aria-hidden className="size-3.5" />
          </a>
        </div>
        <nav aria-label="Enlaces del pie de página" className="flex flex-wrap gap-x-6 gap-y-3 text-sm">
          <Link href="/#como-funciona" className="hover:text-white">Cómo funciona</Link>
          <Link href="/planes" className="hover:text-white">Planes y precios</Link>
          <Link href="/ingresar" className="hover:text-white">Iniciar sesión</Link>
        </nav>
      </div>
    </footer>
  );
}
