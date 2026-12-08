import type { NextConfig } from "next";
import { buildSecurityHeaders } from "./src/lib/security-headers";

const isDev = process.env.NODE_ENV !== "production";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  cacheComponents: true,
  partialPrefetching: true,
  experimental: {
    // Volver a una sección vista hace menos de 30 s es instantáneo. Lo que cambia solo (fila, cobro,
    // caja) se refresca por su cuenta y cada cobro/guardado llama a router.refresh().
    staleTimes: { dynamic: 30 },
  },
  // Rutas que se movieron (reorganización del menú, 04/12/2026).
  async redirects() {
    return [
      { source: "/mostrador/historial/ventas", destination: "/mostrador/ventas", permanent: false },
      { source: "/mostrador/historial/cierres", destination: "/mostrador/caja/cierres", permanent: false },
      { source: "/panel/catalogo", destination: "/panel/servicios", permanent: false },
    ];
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: buildSecurityHeaders({
          isDev,
          supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL,
        }),
      },
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
