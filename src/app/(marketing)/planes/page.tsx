import type { Metadata } from "next";
import { Faq } from "@/components/marketing/landing/faq";
import { marketingMetadata } from "@/components/marketing/landing/meta";
import { Pricing } from "@/components/marketing/landing/pricing";
import { getPublicPlans } from "@/modules/platform/billing/public-plans";

const title = "Planes y precios";
const description = "Inicial, Pro y Multi-sucursal, en guaraníes. Los primeros 10 días son gratis, sin tarjeta.";

export const metadata: Metadata = marketingMetadata({ title, description, path: "/planes" });

/** Misma fuente y mismo componente que los precios de la portada. */
export default async function Page() {
  const plans = await getPublicPlans();
  return (
    <main id="contenido" tabIndex={-1}>
      <Pricing plans={plans} headingLevel={1} />
      <Faq />
    </main>
  );
}
