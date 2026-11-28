// @vitest-environment node
import { expect, test, vi } from "vitest";
import { cookies } from "next/headers";
import { publicEnv } from "@/lib/env";
import { createClient } from "./server";

vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ cookies: vi.fn() }));
vi.mock("@/lib/env", () => ({ publicEnv: vi.fn() }));

test("espera las cookies de la solicitud antes de leer la configuración de Supabase", async () => {
  const noRequest = new Error("Las cookies todavía no están disponibles");
  vi.mocked(cookies).mockRejectedValueOnce(noRequest);

  await expect(createClient()).rejects.toBe(noRequest);
  expect(publicEnv).not.toHaveBeenCalled();
});
