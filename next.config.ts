import type { NextConfig } from "next";
import { buildSecurityHeaders } from "./src/lib/security-headers";

const isDev = process.env.NODE_ENV !== "production";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  cacheComponents: true,
  partialPrefetching: true,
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
