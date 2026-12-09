import type { PlanInfo } from "@/modules/platform/billing/queries";
import { FAQ } from "./faq";

/** Datos estructurados: SoftwareApplication (con precios de la base) y FAQPage. */
export function JsonLd({ plans, siteUrl }: { plans: PlanInfo[]; siteUrl: string }) {
  const data = [
    {
      "@context": "https://schema.org",
      "@type": "SoftwareApplication",
      name: "Glød",
      applicationCategory: "BusinessApplication",
      operatingSystem: "Web",
      url: siteUrl,
      inLanguage: "es-PY",
      description: "Turnos por orden de llegada, cobro, caja y comisiones para barberías de Paraguay.",
      publisher: { "@type": "Organization", name: "Manageopy", url: "https://www.manageopy.com/" },
      offers: plans.map((p) => ({ "@type": "Offer", name: p.name, price: p.priceGs, priceCurrency: "PYG" })),
    },
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: FAQ.map(({ q, a }) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })),
    },
  ];
  // JSON seguro dentro de <script>: escapa «<» para que nadie cierre la etiqueta.
  const json = JSON.stringify(data).replace(/</g, "\\u003c");
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: json }} />;
}
