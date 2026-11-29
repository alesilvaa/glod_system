import { describe, expect, test } from "vitest";
import { buildCsp, buildSecurityHeaders } from "./security-headers";

describe("security-headers", () => {
  test("en producción incluye HSTS, CSP sin unsafe-eval y upgrade-insecure-requests", () => {
    const headers = buildSecurityHeaders({
      isDev: false,
      supabaseUrl: "https://abcxyz.supabase.co",
    });
    const map = new Map(headers.map((h) => [h.key, h.value]));

    expect(map.get("X-Frame-Options")).toBe("DENY");
    expect(map.get("X-Content-Type-Options")).toBe("nosniff");
    expect(map.get("Cross-Origin-Opener-Policy")).toBe("same-origin-allow-popups");
    expect(map.get("Strict-Transport-Security")).toContain("max-age=63072000");

    const csp = map.get("Content-Security-Policy") ?? "";
    expect(csp).not.toContain("'unsafe-eval'");
    expect(csp).toContain("upgrade-insecure-requests");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("https://abcxyz.supabase.co");
    expect(csp).toContain("wss://abcxyz.supabase.co");
    expect(csp).toContain("https://*.googleusercontent.com");
    expect(csp).toContain("https://challenges.cloudflare.com");
  });

  test("en desarrollo omite HSTS y upgrade-insecure-requests para no romper localhost", () => {
    const headers = buildSecurityHeaders({
      isDev: true,
      supabaseUrl: "http://127.0.0.1:54321",
    });
    const map = new Map(headers.map((h) => [h.key, h.value]));

    expect(map.has("Strict-Transport-Security")).toBe(false);
    const csp = map.get("Content-Security-Policy") ?? "";
    expect(csp).toContain("'unsafe-eval'");
    expect(csp).not.toContain("upgrade-insecure-requests");
    expect(csp).toContain("http://127.0.0.1:54321");
    expect(csp).toContain("ws://127.0.0.1:54321");
  });

  test("ignora una URL de Supabase malformada sin romper la CSP", () => {
    const csp = buildCsp({ isDev: false, supabaseUrl: "javascript:alert(1)" });
    expect(csp).not.toContain("javascript:");
    expect(csp).toContain("default-src 'self'");
  });
});
