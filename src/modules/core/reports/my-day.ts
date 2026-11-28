"use client";

import { useQuery } from "@tanstack/react-query";
import { z } from "zod";
import { createClient } from "@/lib/supabase/client";

const myDaySchema = z.object({
  day: z.string(),
  services_count: z.number(),
  revenue_gs: z.number(),
  goal_gs: z.number().nullable(),
  goal_services: z.number().nullable(),
  items: z.array(z.object({ name: z.string(), qty: z.number(), total_gs: z.number(), at: z.string(), type: z.enum(["service", "product"]) })),
});
export type MyDay = z.infer<typeof myDaySchema>;

/** Lo que hizo el barbero hoy (solo ventas cobradas). */
export function useMyDay(staffId: string, enabled = true) {
  return useQuery({
    queryKey: ["my-day", staffId],
    queryFn: async () => {
      const { data, error } = await createClient().rpc("my_day", { _staff: staffId });
      if (error) throw error;
      return myDaySchema.parse(data);
    },
    refetchInterval: 30_000,
    enabled,
  });
}
