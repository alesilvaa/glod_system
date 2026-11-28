import "server-only";

import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { publicEnv } from "@/lib/env";
import type { Database } from "./database.types";

/** Cliente para Server Components, Server Actions y Route Handlers. Respeta RLS. */
export async function createClient() {
  // Las cookies pertenecen a la solicitud. Esperarlas primero evita validar
  // Supabase al prerenderizar páginas que consultan datos como /planes.
  const cookieStore = await cookies();
  const env = publicEnv();

  return createServerClient<Database>(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) cookieStore.set(name, value, options);
        } catch {
          // Llamado desde un Server Component: no puede escribir cookies. El proxy refresca la sesión.
        }
      },
    },
  });
}
