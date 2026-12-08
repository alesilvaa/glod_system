import type { Metadata } from "next";
import { Closing } from "@/components/marketing/landing/closing";
import { Faq } from "@/components/marketing/landing/faq";
import { FeaturesBento } from "@/components/marketing/landing/features-bento";
import { Hero } from "@/components/marketing/landing/hero";
import { HowItWorks } from "@/components/marketing/landing/how-it-works";
import { JsonLd } from "@/components/marketing/landing/json-ld";
import { MobileCtaBar } from "@/components/marketing/landing/mobile-cta-bar";
import { PoleSeparator } from "@/components/marketing/landing/motion";
import { PeopleTabs } from "@/components/marketing/landing/people-tabs";
import { Pricing } from "@/components/marketing/landing/pricing";
import { ProblemFlip } from "@/components/marketing/landing/problem-flip";
import { marketingMetadata } from "@/components/marketing/landing/meta";
import { TrustStrip } from "@/components/marketing/landing/trust-strip";
import { publicEnv } from "@/lib/env";
import { getPublicPlans } from "@/modules/platform/billing/public-plans";

const title = "Glød | Turnos, cobro y caja para barberías";
const description =
  "Tus clientes sacan número por QR y siguen su turno en el celular y en la tele. Vos ves quién atiende y cuánto se cobró. Probá gratis 10 días.";

export const metadata: Metadata = marketingMetadata({ title, description, path: "/", absoluteTitle: true });

export default async function HomePage() {
  const plans = await getPublicPlans();
  return (
    <>
      <main id="contenido" tabIndex={-1}>
        <Hero />
        <PoleSeparator />
        <TrustStrip />
        <ProblemFlip />
        <HowItWorks />
        <FeaturesBento />
        <PeopleTabs />
        <Pricing plans={plans} />
        <Faq />
        <Closing />
      </main>
      <MobileCtaBar />
      <JsonLd plans={plans} siteUrl={publicEnv().NEXT_PUBLIC_SITE_URL} />
    </>
  );
}
