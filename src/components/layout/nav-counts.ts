"use client";

import { useQuery } from "@tanstack/react-query";
import { z } from "zod";
import { createClient } from "@/lib/supabase/client";

const countsSchema = z.object({ waiting: z.number(), to_charge: z.number(), cash_open: z.boolean() });
export type NavCounts = z.infer<typeof countsSchema>;

export const navCountsKey = (branchId: string) => ["nav", branchId] as const;

/** Cuántos esperan, cuántos falta cobrar y si la caja está abierta (se refresca solo). */
export function useNavCounts(branchId: string) {
  return useQuery({
    queryKey: navCountsKey(branchId),
    queryFn: async () => {
      const { data, error } = await createClient().rpc("get_nav_counts", { _branch: branchId });
      if (error) throw error;
      return countsSchema.parse(data);
    },
    refetchInterval: 10_000,
  });
}
