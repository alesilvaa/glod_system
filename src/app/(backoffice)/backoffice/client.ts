"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import type { Database } from "@/lib/supabase/database.types";
import { previewSchema } from "./schema";

type Fns = Database["public"]["Functions"];
type BoFn = Extract<keyof Fns, `bo_${string}`>;
type Call = { [F in BoFn]: { fn: F; args: Fns[F]["Args"]; done: string } }[BoFn];

/** Acción del backoffice: la base valida que seas administrador y deja registro. */
export function useBo() {
  const router = useRouter();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (call: Call) => {
      const { error } = await createClient().rpc(call.fn, call.args as never);
      if (error) throw error;
    },
    onSuccess: (_d, call) => { toast.success(call.done); },
    onError: (e: { code?: string; message: string }) => {
      toast.error(e.code === "42501" || e.code?.startsWith("P0") ? e.message : "No se pudo. Probá de nuevo.");
    },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: ["bo-preview"] });
      router.refresh();
    },
  });
}

type PreviewArgs = { _plan?: string; _months?: number; _days?: number };

/** Cómo quedaría la cuenta. Sale de la misma función de la base que después lo aplica. */
export function usePreview(orgId: string, args: PreviewArgs | null) {
  return useQuery({
    queryKey: ["bo-preview", orgId, args],
    enabled: args !== null,
    gcTime: 0,
    retry: false,
    queryFn: async () => {
      const { data, error } = await createClient().rpc("bo_preview_period", { _org: orgId, ...args });
      if (error) throw error;
      return previewSchema.parse(data);
    },
  });
}
