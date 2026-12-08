import type { MetadataRoute } from "next";
import { publicEnv } from "@/lib/env";

export default function robots(): MetadataRoute.Robots {
  const site = publicEnv().NEXT_PUBLIC_SITE_URL;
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
