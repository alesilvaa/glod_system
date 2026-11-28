"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { EmptyState } from "@/components/states/states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { formatGs } from "@/lib/money";
import type { CatalogData } from "../types";
import { ProductEditor } from "./product-editor";
import { ServiceEditor } from "./service-editor";
import { StaffEditor } from "./staff-editor";
import { ActiveBadge, EditorPanel, Initials, ListRow } from "./ui-bits";

type Tab = "equipo" | "servicios" | "productos";
type Selection = { id: string } | "new" | null;

const ADD_LABEL: Record<Tab, string> = { equipo: "Agregar barbero", servicios: "Agregar servicio", productos: "Agregar producto" };
const EMPTY_HINT: Record<Tab, string> = {
  equipo: "Elegí un barbero para editarlo.",
  servicios: "Elegí un servicio para editarlo.",
  productos: "Elegí un producto para editarlo o ajustar su stock.",
};

export function CatalogView({ data, orgId, branch, branches, showCommission, stockEnabled, isOwner, canWrite, maxStaff }: {
  data: CatalogData;
  orgId: string;
  branch: { id: string; name: string };
  branches: { id: string; name: string }[];
  showCommission: boolean;
  /** Control de stock (plan Pro). */
  stockEnabled: boolean;
  isOwner: boolean;
  canWrite: boolean;
  /** Infinity = ilimitado. */
  maxStaff: number;
}) {
  const [tab, setTab] = useState<Tab>("equipo");
  const [selection, setSelection] = useState<Selection>(null);
  const close = () => setSelection(null);
  const selectedId = selection && selection !== "new" ? selection.id : null;
  const activeStaff = data.staff.filter((s) => s.active).length;

  function add() {
    if (tab === "equipo" && activeStaff >= maxStaff) {
      toast.error(`Tu plan permite hasta ${maxStaff} barberos activos. Desactivá uno o mejorá tu plan.`);
      return;
    }
    setSelection("new");
  }

  const service = tab === "servicios" && selectedId ? data.services.find((s) => s.id === selectedId) ?? null : null;
  const product = tab === "productos" && selectedId ? data.products.find((p) => p.id === selectedId) ?? null : null;
  const member = tab === "equipo" && selectedId ? data.staff.find((s) => s.id === selectedId) ?? null : null;
  const open = selection !== null;
  const editorKey = `${tab}-${selectedId ?? "new"}`;

  const title =
    tab === "equipo" ? (member ? `Editar: ${member.displayName}` : "Nuevo barbero")
    : tab === "servicios" ? (service ? `Editar: ${service.name}` : "Nuevo servicio")
    : product ? `Editar: ${product.name}` : "Nuevo producto";

  return (
    <main className="mx-auto flex w-full max-w-[1200px] flex-1 flex-col gap-6 p-4 lg:p-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-headline-lg uppercase">Catálogo y equipo</h1>
          <p className="text-body-md text-on-blue-muted">Barberos, servicios y productos de {branch.name}.</p>
        </div>
        <Button size="touch" className="bg-surface text-primary hover:bg-surface-tint" onClick={add} disabled={!canWrite}>
          <Plus strokeWidth={1.75} /> {ADD_LABEL[tab]}
        </Button>
      </header>

      <Tabs value={tab} onValueChange={(v) => { setTab(v as Tab); close(); }}>
        <TabsList className="h-12 rounded-xl border border-app-border bg-app-bg-elevated p-1">
          {(["equipo", "servicios", "productos"] as const).map((t) => (
            <TabsTrigger key={t} value={t}
              className="h-10 rounded-lg px-4 text-body-md text-on-app-bg data-active:bg-surface data-active:text-primary">
              {t === "equipo" ? "Equipo" : t === "servicios" ? "Servicios" : "Productos"}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      {!canWrite ? (
        <p role="status" className="rounded-xl bg-danger-bg px-4 py-3 text-label-lg text-on-danger-bg">
          Tu cuenta está en solo lectura. Elegí un plan para volver a editar.
        </p>
      ) : null}

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_420px]">
        <section aria-label={tab} className="overflow-hidden rounded-2xl bg-surface text-text-main">
          {tab === "equipo" ? (
            <>
              {Number.isFinite(maxStaff) ? (
                <p className="border-b border-border-subtle px-5 py-3 text-label-lg text-text-muted">
                  {activeStaff} de {maxStaff} barberos activos en tu plan
                </p>
              ) : null}
              {data.staff.length === 0 ? (
                <EmptyState title="Todavía no cargaste barberos" description="Agregá al menos uno para empezar a atender la fila." />
              ) : (
                <ul className="divide-y divide-border-subtle">
                  {data.staff.map((s) => (
                    <ListRow key={s.id} label={s.displayName} selected={selectedId === s.id} onClick={() => setSelection({ id: s.id })}>
                      <Initials name={s.displayName} url={s.photoUrl} />
                      <span className="flex min-w-0 flex-1 flex-col">
                        <span className="font-display text-headline-sm">{s.displayName}</span>
                        <span className="truncate text-label-lg text-text-muted">
                          {[s.chairLabel, s.branchName, showCommission ? `Comisión ${s.commissionPct}%` : null].filter(Boolean).join(" · ")}
                        </span>
                      </span>
                      <ActiveBadge active={s.active} />
                    </ListRow>
                  ))}
                </ul>
              )}
            </>
          ) : tab === "servicios" ? (
            data.services.length === 0 ? (
              <EmptyState title="Todavía no cargaste servicios" description="Agregá tus cortes y servicios con su precio." />
            ) : (
              <ul className="divide-y divide-border-subtle">
                {data.services.map((s) => (
                  <ListRow key={s.id} label={s.name} selected={selectedId === s.id} onClick={() => setSelection({ id: s.id })}>
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="text-body-lg">{s.name}</span>
                      <span className="text-label-lg text-text-muted">{s.durationMin} min</span>
                    </span>
                    <span className="num text-headline-md text-primary">{formatGs(s.priceGs)}</span>
                    {!s.active ? <ActiveBadge active={false} /> : null}
                  </ListRow>
                ))}
              </ul>
            )
          ) : data.products.length === 0 ? (
            <EmptyState title="Todavía no cargaste productos" description="Agregá lo que vendés en el local (pomadas, aceites…)." />
          ) : (
            <ul className="divide-y divide-border-subtle">
              {data.products.map((p) => {
                const low = stockEnabled && p.trackStock && p.qty <= p.minStock;
                return (
                  <ListRow key={p.id} label={p.name} selected={selectedId === p.id} onClick={() => setSelection({ id: p.id })}>
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="text-body-lg">{p.name}</span>
                      <span className="text-label-lg text-text-muted">{formatGs(p.priceGs)}</span>
                    </span>
                    {stockEnabled && p.trackStock ? (
                      <Badge className={`rounded-full ${low ? "bg-danger-bg text-on-danger-bg" : "bg-neutral-bg text-on-neutral-bg"}`}>
                        {p.qty} en stock
                      </Badge>
                    ) : null}
                    {!p.active ? <ActiveBadge active={false} /> : null}
                  </ListRow>
                );
              })}
            </ul>
          )}
        </section>

        <EditorPanel open={open} title={title} onClose={close} emptyHint={EMPTY_HINT[tab]}
          aside={member?.chairLabel ? <span className="text-label-sm text-primary">{member.chairLabel}</span> : null}>
          {tab === "equipo" ? (
            <StaffEditor key={editorKey} member={member} orgId={orgId} branches={branches} defaultBranchId={branch.id}
              showCommission={showCommission} canWrite={canWrite} onSaved={close} />
          ) : tab === "servicios" ? (
            <ServiceEditor key={editorKey} service={service} showCommission={showCommission} canWrite={canWrite} onSaved={close} />
          ) : (
            <ProductEditor key={editorKey} product={product} branchName={branch.name} showCommission={showCommission}
              stockEnabled={stockEnabled} isOwner={isOwner}
              canWrite={canWrite} onSaved={() => (product ? undefined : close())} />
          )}
        </EditorPanel>
      </div>
    </main>
  );
}
