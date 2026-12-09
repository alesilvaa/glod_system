"use server";

import { createHash, randomUUID } from "node:crypto";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { turnCookie } from "./cookies";
import { CUSTOMER_COOKIE } from "./customer-cookie";
import { createVisitAsServer } from "./create.server";

export type TakeNumberState = { error?: string; fields?: { name: string; phone: string } };

const DEVICE_COOKIE = "glod_dev";

/** IP del cliente → huella anónima (no guardamos la IP). */
function ipKey(h: Headers): string {
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "desconocida";
  return createHash("sha256").update(`glod:${new Date().toISOString().slice(0, 10)}:${ip}`).digest("hex").slice(0, 32);
}

export async function takeNumber(_prev: TakeNumberState, formData: FormData): Promise<TakeNumberState> {
  const fields = { name: String(formData.get("name") ?? ""), phone: String(formData.get("phone") ?? "") };
  const parsed = z.object({
    slug: z.string().min(1),
    branchId: z.guid(),
    name: z.string().trim().min(1, "Ingresá tu nombre").max(40, "Máximo 40 letras"),
    phone: z.string().trim().max(20),
    staffId: z.string(),
  }).safeParse({ ...fields, slug: formData.get("slug"), branchId: formData.get("branchId"), staffId: formData.get("staffId") ?? "" });
  if (!parsed.success) return { error: parsed.error.issues[0].message, fields };
  const v = parsed.data;

  const jar = await cookies();
  let device = jar.get(DEVICE_COOKIE)?.value;
  if (!device) {
    device = randomUUID();
    jar.set(DEVICE_COOKIE, device, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 60 * 60 * 24 * 365 });
  }

  const { data, error } = await createVisitAsServer({
    slug: v.slug, branchId: v.branchId, name: v.name, phone: v.phone || null,
    staffId: v.staffId || null, ipKey: ipKey(await headers()), deviceKey: device,
  });
  if (error) {
    return { error: error.code === "P0001" ? error.message : error.code === "P0002" ? "Ese local no existe." : "No pudimos darte un número. Probá de nuevo.", fields };
  }
  const token = (data as { public_token: string }).public_token;
  jar.set(turnCookie(v.branchId), token, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 60 * 60 * 16 });
  // La próxima vez, en este celular: "Hola, Carlos" y un solo botón.
  jar.set(CUSTOMER_COOKIE, JSON.stringify({ name: v.name, phone: v.phone }), {
    httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 60 * 60 * 24 * 180,
  });
  redirect(`/fila/${token}`);
}
