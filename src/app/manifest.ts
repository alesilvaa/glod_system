import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Glød — Barberías",
    short_name: "Glød",
    description: "Turnos por orden de llegada, cobro, caja y comisiones para barberías.",
    lang: "es-PY",
    start_url: "/mostrador",
    display: "standalone",
    background_color: "#0F296B",
    theme_color: "#0F296B",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
