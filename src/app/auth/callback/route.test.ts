// @vitest-environment node
import { beforeEach, describe, expect, test, vi } from "vitest";
import { NextRequest } from "next/server";

const exchangeCodeForSession = vi.fn();
const verifyOtp = vi.fn();
const autoSelectBranch = vi.fn();
const listAccess = vi.fn();

vi.mock("@/lib/supabase/server", () => ({
  createClient: vi.fn(async () => ({
    auth: { exchangeCodeForSession, verifyOtp },
  })),
}));

vi.mock("@/modules/core/tenants/actions", () => ({
  autoSelectBranch: () => autoSelectBranch(),
}));

vi.mock("@/modules/core/tenants/context", () => ({
  listAccess: () => listAccess(),
}));

vi.mock("@/lib/env", () => ({
  publicEnv: () => ({
    NEXT_PUBLIC_SUPABASE_URL: "https://demo.supabase.co",
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "pk_test",
    NEXT_PUBLIC_SITE_URL: "https://glod.manageopy.com",
  }),
}));

import { GET } from "./route";

beforeEach(() => {
  vi.clearAllMocks();
});

describe("GET /auth/callback", () => {
  test("si OAuth vuelve con ?error=access_denied redirige a /ingresar?error=oauth con no-store", async () => {
    const req = new NextRequest("http://localhost:3000/auth/callback?error=access_denied");
    const res = await GET(req);
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe("http://localhost:3000/ingresar?error=oauth");
    expect(res.headers.get("cache-control")).toBe("no-store");
  });

  test("si falla recovery redirige a /recuperar-clave?error=enlace", async () => {
    verifyOtp.mockResolvedValueOnce({ error: new Error("expired") });
    const req = new NextRequest("http://localhost:3000/auth/callback?token_hash=abc&type=recovery&next=/nueva-clave");
    const res = await GET(req);
    expect(res.headers.get("location")).toBe("http://localhost:3000/recuperar-clave?error=enlace");
  });

  test("rechaza un type de OTP desconocido", async () => {
    const req = new NextRequest("http://localhost:3000/auth/callback?token_hash=abc&type=inventado");
    const res = await GET(req);
    expect(verifyOtp).not.toHaveBeenCalled();
    expect(res.headers.get("location")).toBe("http://localhost:3000/ingresar?error=auth");
  });

  test("usuario nuevo por OAuth sin negocios va directo a /empezar/negocio", async () => {
    exchangeCodeForSession.mockResolvedValueOnce({ error: null });
    autoSelectBranch.mockResolvedValueOnce("/elegir-sucursal");
    listAccess.mockResolvedValueOnce([]);

    const req = new NextRequest("http://localhost:3000/auth/callback?code=oauth-code");
    const res = await GET(req);
    expect(res.headers.get("location")).toBe("http://localhost:3000/empezar/negocio");
  });

  test("usuario existente con 1 sucursal va directo a su pantalla inicial", async () => {
    exchangeCodeForSession.mockResolvedValueOnce({ error: null });
    autoSelectBranch.mockResolvedValueOnce("/mostrador");

    const req = new NextRequest("http://localhost:3000/auth/callback?code=oauth-code");
    const res = await GET(req);
    expect(res.headers.get("location")).toBe("http://localhost:3000/mostrador");
  });

  test("enlaces de invitación y nueva clave respetan su destino directo", async () => {
    verifyOtp.mockResolvedValueOnce({ error: null });
    const req = new NextRequest("http://localhost:3000/auth/callback?token_hash=xyz&type=invite&next=/invitacion/tok-1");
    const res = await GET(req);
    expect(autoSelectBranch).not.toHaveBeenCalled();
    expect(res.headers.get("location")).toBe("http://localhost:3000/invitacion/tok-1");
  });

  test("ignora intentos de redirección abierta en ?next=", async () => {
    exchangeCodeForSession.mockResolvedValueOnce({ error: null });
    autoSelectBranch.mockResolvedValueOnce("/panel");

    const req = new NextRequest("http://localhost:3000/auth/callback?code=ok&next=//evil.com");
    const res = await GET(req);
    expect(res.headers.get("location")).toBe("http://localhost:3000/panel");
  });
});
