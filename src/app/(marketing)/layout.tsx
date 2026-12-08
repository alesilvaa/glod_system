import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Caveat } from "next/font/google";
import { LandingFooter } from "@/components/marketing/landing/footer";
import { Loader } from "@/components/marketing/landing/loader";
import { LandingNav } from "@/components/marketing/landing/nav";
import { MotionRoot } from "@/components/marketing/landing/motion";
import { publicEnv } from "@/lib/env";
import "@/components/marketing/landing.css";

// Letra manuscrita solo para los papeles de «Sin Glød».
const caveat = Caveat({ variable: "--font-caveat", subsets: ["latin"], weight: ["600"], display: "swap", preload: false });

export const metadata: Metadata = {
  metadataBase: new URL(publicEnv().NEXT_PUBLIC_SITE_URL),
  publisher: "Manageopy",
};

export default function MarketingLayout({ children }: { children: ReactNode }) {
  return (
    <div className={`gl ${caveat.variable}`}>
      <Loader />
      {/* Sin JavaScript, lo que entra animado se ve igual. */}
      <noscript>
        <style>{"[data-reveal]{opacity:1!important;transform:none!important}"}</style>
      </noscript>
      <a href="#contenido" className="sr-only z-50 focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:rounded-lg focus:bg-white focus:p-3 focus:text-text-main">
        Saltar al contenido
      </a>
      <MotionRoot>
        <LandingNav />
        {children}
        <LandingFooter />
      </MotionRoot>
    </div>
  );
}
