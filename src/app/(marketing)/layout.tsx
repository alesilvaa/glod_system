import type { ReactNode } from "react";
import { LandingFooter } from "@/components/marketing/landing-footer";
import { LandingNav } from "@/components/marketing/landing-nav";

export default function MarketingLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col bg-[#101423] text-white">
      <a href="#contenido" className="sr-only z-40 focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:rounded-lg focus:bg-white focus:p-3 focus:text-[#101423]">
        Saltar al contenido
      </a>
      <LandingNav />
      {children}
      <LandingFooter />
    </div>
  );
}
