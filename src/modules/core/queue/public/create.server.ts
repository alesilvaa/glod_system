import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";

/**
 * public_create_visit solo se puede llamar con la clave secreta: así el límite por IP lo pone el
 * servidor y no se puede saltear llamando a la API desde el navegador.
 */
export async function createVisitAsServer(args: {
  slug: string; branchId: string; name: string; phone: string | null; staffId: string | null; ipKey: string; deviceKey: string;
}) {
  return createAdminClient().rpc("public_create_visit", {
    _slug: args.slug, _branch: args.branchId, _customer_name: args.name, _customer_phone: args.phone as string,
    _requested_staff: args.staffId as string, _ip_key: args.ipKey, _device_key: args.deviceKey,
  });
}
