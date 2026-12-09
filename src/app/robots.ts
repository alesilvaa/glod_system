import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/env";

export default function robots(): MetadataRoute.Robots {
  const site = siteUrl();
  return {
    rules: {
      userAgent: "*",
      allow: ["/", "/planes"],
      // La app, el backoffice y las páginas de cada negocio (QR, fila, tele) no se indexan.
      disallow: ["/api/", "/auth/", "/panel", "/mostrador", "/mi-fila", "/backoffice", "/b/", "/fila/", "/tv/", "/invitacion/"],
    },
    sitemap: `${site}/sitemap.xml`,
    host: site,
  };
}
