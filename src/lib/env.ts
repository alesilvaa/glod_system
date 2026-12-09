import { z } from "zod";

/** Variables públicas (se pueden usar en el navegador). */
const publicSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.url(),
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z.string().min(1),
  NEXT_PUBLIC_SITE_URL: z.url().default("http://localhost:3000"),
});

export type PublicEnv = z.infer<typeof publicSchema>;

export function publicEnv(): PublicEnv {
  const result = safePublicEnv();
  if (!result.success) {
    throw new Error("Faltan variables de Supabase. Copiá .env.example a .env.local (ver README).");
  }
  return result.data;
}

export function safePublicEnv() {
  // Referencias literales para que Next las inyecte en el bundle del cliente.
  return publicSchema.safeParse({
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL || undefined,
  });
}

/**
 * URL pública del sitio. No exige las variables de Supabase: la usan metadatos, robots y
 * sitemap, que se arman en el build aunque esas variables no estén.
 */
export function siteUrl(): string {
  const parsed = z.url().safeParse(process.env.NEXT_PUBLIC_SITE_URL || undefined);
  return parsed.success ? parsed.data.replace(/\/$/, "") : "http://localhost:3000";
}
