"use client";

import { UserCheck, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatRelative } from "@/lib/dates";
import { formatPhone } from "@/lib/phone";
import { useCustomerSearch } from "../client";
import type { CustomerMatch } from "../schema";

/** "12 visitas · vino hace 3 días · lo atiende Gustavo" */
export function customerSummary(c: Pick<CustomerMatch, "visits" | "last_visit_at" | "usual_staff">): string {
  if (c.visits === 0) return "Todavía sin visitas";
  return [
    `${c.visits} ${c.visits === 1 ? "visita" : "visitas"}`,
    c.last_visit_at ? `vino ${formatRelative(c.last_visit_at)}` : null,
    c.usual_staff ? `lo atiende ${c.usual_staff}` : null,
  ].filter(Boolean).join(" · ");
}

/** Clientes que coinciden con lo que se va escribiendo (nombre o celular). Tocar uno lo elige. */
export function CustomerMatches({ orgId, name, phone, onPick }: {
  orgId: string;
  name: string;
  phone: string;
  onPick: (c: CustomerMatch) => void;
}) {
  // Con 6 o más números escritos en el celular, se busca por celular; si no, por nombre.
  const digits = phone.replace(/\D/g, "");
  const q = digits.length >= 6 ? digits : name;
  const search = useCustomerSearch(orgId, q);
  const matches = q.trim().length >= 2 ? (search.data ?? []) : [];
  if (matches.length === 0) return null;
  const samePhone = digits.length >= 6 && matches.length === 1;

  return (
    <div className="flex flex-col gap-2">
      <p className="text-label-lg text-text-muted">{samePhone ? "Ese celular ya es de un cliente" : "Clientes que coinciden"}</p>
      <ul aria-label="Clientes que coinciden" className="flex flex-col gap-2">
        {matches.slice(0, 4).map((c) => (
          <li key={c.id}>
            <button type="button" onClick={() => onPick(c)} aria-label={`Usar cliente ${c.name}`}
              className="flex min-h-14 w-full items-center gap-3 rounded-xl border border-border-subtle px-3 py-2 text-left hover:border-primary hover:bg-surface-tint">
              <UserCheck aria-hidden className="size-5 shrink-0 text-primary" strokeWidth={1.75} />
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="truncate text-body-md font-medium">{c.name} <span className="font-normal text-text-muted">· {formatPhone(c.phone)}</span></span>
                <span className="truncate text-label-sm text-text-muted">{customerSummary(c)}</span>
              </span>
              <span className="shrink-0 text-label-lg text-primary">Usar</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** El cliente elegido, con sus datos y para cambiarlo. */
export function PickedCustomer({ customer, onClear, children }: { customer: CustomerMatch; onClear: () => void; children?: React.ReactNode }) {
  return (
    <section aria-label="Cliente elegido" className="flex flex-col gap-3 rounded-xl border-2 border-primary bg-surface-tint p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col">
          <span className="text-body-lg font-medium">{customer.name}</span>
          <span className="text-label-lg text-text-muted">{formatPhone(customer.phone)} · {customerSummary(customer)}</span>
        </div>
        <Button type="button" variant="ghost" size="touch" onClick={onClear}><X /> Cambiar</Button>
      </div>
      {children}
    </section>
  );
}
