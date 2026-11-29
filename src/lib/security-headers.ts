export type SecurityHeader = { key: string; value: string };

function parseOrigin(rawUrl: string | undefined): { http: string; ws: string } | null {
  if (!rawUrl) return null;
  try {
    const u = new URL(rawUrl);
    if (u.protocol !== "http:" && u.protocol !== "https:") return null;
    const wsProtocol = u.protocol === "https:" ? "wss:" : "ws:";
    return { http: u.origin, ws: `${wsProtocol}//${u.host}` };
  } catch {
    return null;
  }
}

/**
 * Construye la Content-Security-Policy compatible con Next.js 16 (cacheComponents),
 * Supabase (Auth/Storage/Realtime), PWA (sw.js), Google OAuth (avatares) y Cloudflare Turnstile.
 */
export function buildCsp({ isDev, supabaseUrl }: { isDev: boolean; supabaseUrl?: string }): string {
  const sb = parseOrigin(supabaseUrl);

  const scriptSrc = [
    "'self'",
    "'unsafe-inline'",
    ...(isDev ? ["'unsafe-eval'"] : []),
    "https://challenges.cloudflare.com",
  ];

  const imgSrc = [
    "'self'",
    "blob:",
    "data:",
    "https://*.supabase.co",
    "https://*.googleusercontent.com",
    ...(sb ? [sb.http] : []),
  ];

  const connectSrc = [
    "'self'",
    "https://*.supabase.co",
    "wss://*.supabase.co",
    "https://challenges.cloudflare.com",
    "https://*.ingest.sentry.io",
    "https://*.ingest.us.sentry.io",
    ...(sb ? [sb.http, sb.ws] : []),
    ...(isDev ? ["http://127.0.0.1:*", "ws://127.0.0.1:*", "http://localhost:*", "ws://localhost:*"] : []),
  ];

  const formAction = ["'self'", ...(sb ? [sb.http] : [])];

  const directives = [
    "default-src 'self'",
    `script-src ${Array.from(new Set(scriptSrc)).join(" ")}`,
    "style-src 'self' 'unsafe-inline'",
    `img-src ${Array.from(new Set(imgSrc)).join(" ")}`,
    "font-src 'self' data:",
    `connect-src ${Array.from(new Set(connectSrc)).join(" ")}`,
    "frame-src https://challenges.cloudflare.com",
    "worker-src 'self'",
    "manifest-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    `form-action ${Array.from(new Set(formAction)).join(" ")}`,
    "frame-ancestors 'none'",
    ...(!isDev ? ["upgrade-insecure-requests"] : []),
  ];

  return directives.join("; ");
}

/** Headers HTTP de seguridad para todas las rutas de la app. */
export function buildSecurityHeaders({ isDev, supabaseUrl }: { isDev: boolean; supabaseUrl?: string }): SecurityHeader[] {
  const headers: SecurityHeader[] = [
    { key: "Content-Security-Policy", value: buildCsp({ isDev, supabaseUrl }) },
    { key: "X-Frame-Options", value: "DENY" },
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), browsing-topics=()" },
    // Permite popups de OAuth (ej. Google) sin exponer window.opener a orígenes externos.
    { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" },
  ];

  if (!isDev) {
    headers.push({ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" });
  }

  return headers;
}
