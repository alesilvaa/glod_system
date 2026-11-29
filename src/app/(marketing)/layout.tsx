import type { ReactNode } from "react";
import { LandingFooter } from "@/components/marketing/landing-footer";
import { LandingNav } from "@/components/marketing/landing-nav";
import "@/components/marketing/landing.css";

export default function MarketingLayout({ children }: { children: ReactNode }) {
  return (
    <div className="glod-marketing">
      <a href="#contenido" className="sr-only z-40 focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:rounded-lg focus:bg-white focus:p-3">
        Saltar al contenido
      </a>
      <LandingNav />
      {children}
      <LandingFooter />
    </div>
  );
}
