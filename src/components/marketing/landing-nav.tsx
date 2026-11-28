import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { GlodMark } from "@/components/layout/glod-mark";

export function LandingNav() {
  return (
    <header className="sticky top-0 z-30 border-b border-white/10 bg-[#101423]/95 backdrop-blur-md">
      <div className="mx-auto flex h-17 max-w-[1360px] items-center justify-between gap-2 px-4 sm:px-8 lg:h-19 lg:px-12">
        <Link href="/" aria-label="Glød, inicio" className="rounded-md focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-300">
          <GlodMark />
        </Link>
        <nav aria-label="Producto" className="hidden items-center gap-7 text-sm text-[#c2cbe4] md:flex">
          <Link href="/#como-funciona" className="hover:text-white">Cómo funciona</Link>
          <Link href="/#para-tu-equipo" className="hover:text-white">Para tu equipo</Link>
          <Link href="/planes" className="hover:text-white">Planes</Link>
        </nav>
        <div className="flex items-center gap-2 sm:gap-5">
          <Link href="/ingresar" className="inline-flex min-h-12 items-center px-2 text-sm font-semibold text-[#dbe2f6] hover:text-white">Ingresar</Link>
          <Link href="/empezar" className="inline-flex min-h-12 items-center gap-1.5 rounded-full border border-[#808ff9]/55 px-3.5 text-sm font-semibold text-white transition-colors hover:bg-[#303d83] sm:px-5">
            Probá gratis <ArrowUpRight aria-hidden className="size-4" />
          </Link>
        </div>
      </div>
    </header>
  );
}
