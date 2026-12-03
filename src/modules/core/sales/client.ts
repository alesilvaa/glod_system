"use client";

import { useQuery } from "@tanstack/react-query";
import { z } from "zod";
import { createClient } from "@/lib/supabase/client";
import { saleSchema } from "./history";

/** Ventas de un día o de una caja (nunca las dos). `live`: se refresca sola. */
export function useSales(branchId: string, by: { day: string } | { sessionId: string }, live: boolean) {
  const args = "day" in by ? { _date: by.day } : { _session: by.sessionId };
  return useQuery({
    queryKey: ["sales", branchId, args],
    queryFn: async () => {
      const { data, error } = await createClient().rpc("list_sales", { _branch: branchId, ...args });
      if (error) throw error;
      return z.array(saleSchema).parse(data);
    },
    refetchInterval: live ? 15_000 : false,
  });
}
