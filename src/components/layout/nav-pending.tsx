"use client";

import { createContext, useCallback, useContext, useEffect, useState, type MouseEvent, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

/**
 * Navegación del menú con respuesta inmediata: al tocar un ítem, el contenido se reemplaza en el
 * acto por un esqueleto (sin esperar al servidor) y vuelve cuando cambia la ruta.
 */
type NavPending = { pendingHref: string | null; start: (href: string) => void };

const Ctx = createContext<NavPending>({ pendingHref: null, start: () => {} });

/** Por si la navegación falla o se cancela: el esqueleto no queda para siempre. */
const MAX_PENDING_MS = 12_000;

export function NavPendingProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [pending, setPending] = useState<{ href: string; from: string } | null>(null);
  // Cambió la ruta (llegó la pantalla, o atrás/adelante del navegador): se limpia durante el render.
  const [lastPath, setLastPath] = useState(pathname);
  if (lastPath !== pathname) {
    setLastPath(pathname);
    setPending(null);
  }

  const start = useCallback((href: string) => setPending({ href, from: pathname }), [pathname]);

  useEffect(() => {
    if (!pending) return;
    const t = setTimeout(() => setPending(null), MAX_PENDING_MS);
    return () => clearTimeout(t);
  }, [pending]);

  const pendingHref = pending && pending.from === pathname ? pending.href : null;

  return <Ctx.Provider value={{ pendingHref, start }}>{children}</Ctx.Provider>;
}

export function useNavPending() {
  return useContext(Ctx);
}

/** onClick para un Link del menú: marca la navegación como pendiente (salvo clic con modificador o misma ruta). */
export function navClick(start: NavPending["start"], pathname: string, href: string, after?: () => void) {
  return (e: MouseEvent<HTMLAnchorElement>) => {
    after?.();
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if (href === pathname) return;
    start(href);
  };
}

/** Área de contenido: mientras se navega muestra el esqueleto; la página vieja queda oculta, no se desmonta. */
export function NavPendingContent({ children }: { children: ReactNode }) {
  const { pendingHref } = useNavPending();
  return (
    <>
      {pendingHref ? <PageSkeleton /> : null}
      <div className={cn("flex min-w-0 flex-1 flex-col", pendingHref && "hidden")}>{children}</div>
    </>
  );
}

const bone = "bg-app-border/70";

/** Esqueleto genérico de una pantalla del panel: título, tarjetas de resumen y lista. */
export function PageSkeleton() {
  return (
    <main aria-busy="true" aria-label="Cargando…" className="flex flex-1 flex-col gap-5 p-4 lg:p-6">
      <div className="flex items-center justify-between gap-4">
        <div className="flex flex-col gap-2">
          <Skeleton className={cn("h-7 w-48 rounded-lg", bone)} />
          <Skeleton className={cn("h-4 w-72 max-w-[60vw]", bone)} />
        </div>
        <Skeleton className={cn("hidden h-11 w-36 rounded-xl sm:block", bone)} />
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="flex flex-col gap-3 rounded-2xl border border-app-border/70 bg-app-bg-elevated/90 p-4">
            <Skeleton className={cn("h-3.5 w-1/2", bone)} />
            <Skeleton className={cn("h-7 w-2/3 rounded-lg", bone)} />
          </div>
        ))}
      </div>
      <div className="flex flex-col gap-3">
        {Array.from({ length: 5 }, (_, i) => (
          <div key={i} className="flex items-center gap-4 rounded-2xl border border-app-border/70 bg-app-bg-elevated/90 p-4">
            <Skeleton className={cn("size-11 shrink-0 rounded-xl", bone)} />
            <div className="flex flex-1 flex-col gap-2">
              <Skeleton className={cn("h-4", i % 2 === 0 ? "w-2/5" : "w-1/2", bone)} />
              <Skeleton className={cn("h-3.5 w-1/4", bone)} />
            </div>
            <Skeleton className={cn("hidden h-9 w-24 rounded-xl sm:block", bone)} />
          </div>
        ))}
      </div>
    </main>
  );
}
