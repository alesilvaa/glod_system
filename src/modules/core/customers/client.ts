"use client";

import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { z } from "zod";
import { createClient } from "@/lib/supabase/client";
import { customerDetailSchema, customerMatchSchema, customerRowSchema } from "./schema";

type PgError = { code?: string; message: string; hint?: string };
export const customerError = (e: PgError) => (e.code === "42501" || e.code?.startsWith("P0") ? e.message : "No se pudo. Probá de nuevo.");

/** Búsqueda mientras se escribe (con una pausa corta para no consultar en cada tecla). */
export function useCustomerSearch(orgId: string, q: string) {
  const [term, setTerm] = useState(q);
  useEffect(() => {
    const t = setTimeout(() => setTerm(q.trim()), 250);
    return () => clearTimeout(t);
  }, [q]);
  return useQuery({
    queryKey: ["customers", "search", orgId, term],
    enabled: term.length >= 2,
    staleTime: 10_000,
    queryFn: async () => {
      const { data, error } = await createClient().rpc("search_customers", { _org: orgId, _q: term });
      if (error) throw error;
      return z.array(customerMatchSchema).parse(data);
    },
  });
}

export function useCustomers(orgId: string) {
  return useQuery({
    queryKey: ["customers", "list", orgId],
    queryFn: async () => {
      const { data, error } = await createClient().rpc("list_customers", { _org: orgId });
      if (error) throw error;
      return z.array(customerRowSchema).parse(data);
    },
  });
}

export function useCustomer(id: string | null) {
  return useQuery({
    queryKey: ["customers", "detail", id],
    enabled: id !== null,
    queryFn: async () => {
      const { data, error } = await createClient().rpc("get_customer", { _customer: id! });
      if (error) throw error;
      return customerDetailSchema.parse(data);
    },
  });
}

type Call =
  | { fn: "save_customer"; args: { _org: string; _customer?: string; _name: string; _phone: string; _notes?: string } }
  | { fn: "forget_customer"; args: { _customer: string; _reason: string } }
  | { fn: "create_visit"; args: { _branch: string; _customer_name: string; _customer: string } };

/** Cambios de clientes (y "Dar número" desde la ficha). Refresca la lista, la ficha y la fila. */
export function useCustomerAction() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (call: Call) => {
      const { data, error } = await createClient().rpc(call.fn, call.args as never);
      if (error) throw error;
      return data as unknown;
    },
    onError: (e: PgError) => toast.error(customerError(e)),
    onSettled: () => {
      qc.invalidateQueries({ queryKey: ["customers"] });
      qc.invalidateQueries({ queryKey: ["queue"] });
      qc.invalidateQueries({ queryKey: ["nav"] });
    },
  });
}
