import type { ReactNode } from "react";
import { AlertTriangle, Inbox, Lock, WifiOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { BarberPoleSpinner, GlodLoader } from "@/components/ui/glod-loader";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

type StateProps = {
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
};

function StateCard({ icon, title, description, action, className }: StateProps & { icon: ReactNode }) {
  return (
    <div
      className={cn(
        "glod-enter flex flex-col items-center gap-3 rounded-2xl bg-surface p-8 text-center text-text-main shadow-[0_12px_32px_-20px_rgba(15,41,107,0.28)]",
        className,
      )}
    >
      <div className="flex size-12 items-center justify-center rounded-full bg-surface-tint text-primary">{icon}</div>
      <h2 className="text-headline-sm">{title}</h2>
      {description ? <p className="max-w-sm text-body-md text-text-muted">{description}</p> : null}
      {action}
    </div>
  );
}

/** Vacío: siempre con la siguiente acción. */
export function EmptyState(props: StateProps) {
  return <StateCard icon={<Inbox className="size-6" strokeWidth={1.75} />} {...props} />;
}

/** Error: mensaje humano + reintentar. El detalle va a Sentry, no a la pantalla. */
export function ErrorState({
  title = "Algo salió mal",
  description = "No pudimos cargar esto. Probá de nuevo en unos segundos.",
  onRetry,
  className,
}: Partial<StateProps> & { onRetry?: () => void }) {
  return (
    <StateCard
      icon={<AlertTriangle className="size-6 text-danger" strokeWidth={1.75} />}
      title={title}
      description={description}
      className={className}
      action={
        onRetry ? (
          <Button size="touch" onClick={onRetry}>
            Reintentar
          </Button>
        ) : null
      }
    />
  );
}

/** Sin permiso: decir quién puede hacerlo. */
export function ForbiddenState({
  title = "No tenés permiso para ver esto",
  description = "Pedile acceso al dueño o encargado del negocio.",
  className,
}: Partial<StateProps>) {
  return (
    <StateCard
      icon={<Lock className="size-6" strokeWidth={1.75} />}
      title={title}
      description={description}
      className={className}
    />
  );
}

const STAGGER_DELAYS = ["", "glod-delay-1", "glod-delay-2", "glod-delay-3", "glod-delay-4"] as const;

/**
 * Cargando: esqueleto con la forma final y pulso de marca Glød.
 * Usá `variant="brand"` para cargas de pantalla/sesión completas.
 */
export function LoadingState({
  rows = 4,
  className,
  label = "Cargando…",
  variant = "skeleton",
  surface = "blue",
}: {
  rows?: number;
  className?: string;
  label?: string;
  variant?: "skeleton" | "brand";
  surface?: "blue" | "light";
}) {
  if (variant === "brand") {
    return (
      <div className={cn("flex min-h-[60dvh] flex-1 items-center justify-center", className)}>
        <GlodLoader label={label} surface={surface} />
      </div>
    );
  }

  const isLight = surface === "light";

  return (
    <div className={cn("flex flex-col gap-3", className)} aria-busy="true" aria-label={label}>
      <div
        className={cn(
          "glod-enter-soft flex items-center gap-2.5 text-label-sm",
          isLight ? "text-text-muted" : "text-on-blue-muted",
        )}
      >
        <BarberPoleSpinner size="xs" tone={isLight ? "default" : "on-dark"} />
        <span>{label}</span>
      </div>
      {Array.from({ length: rows }, (_, i) => (
        <div
          key={i}
          className={cn(
            "glod-enter-soft flex items-center gap-4 rounded-2xl border p-4",
            STAGGER_DELAYS[Math.min(i, STAGGER_DELAYS.length - 1)],
            isLight
              ? "border-border-subtle bg-surface"
              : "border-app-border/70 bg-app-bg-elevated/90",
          )}
        >
          <Skeleton
            className={cn(
              "size-11 shrink-0 rounded-xl",
              isLight ? "glod-shimmer-light bg-surface-tint" : "bg-app-border/70",
            )}
          />
          <div className="flex flex-1 flex-col gap-2">
            <Skeleton
              className={cn(
                "h-4 rounded-md",
                i % 2 === 0 ? "w-2/5" : "w-1/2",
                isLight ? "glod-shimmer-light bg-surface-tint" : "bg-app-border/70",
              )}
            />
            <Skeleton
              className={cn(
                "h-3 rounded-md",
                i % 2 === 0 ? "w-3/5" : "w-2/3",
                isLight ? "glod-shimmer-light bg-muted" : "bg-app-border/45",
              )}
            />
          </div>
          <Skeleton
            className={cn(
              "hidden h-7 w-20 shrink-0 rounded-full sm:block",
              isLight ? "glod-shimmer-light bg-surface-tint" : "bg-app-border/55",
            )}
          />
        </div>
      ))}
    </div>
  );
}

/** Sin conexión: banner fijo; las escrituras se deshabilitan. */
export function OfflineBanner() {
  return (
    <div role="status" className="glod-enter-soft flex items-center gap-2 bg-danger px-4 py-2 text-label-lg text-white">
      <WifiOff className="size-4" strokeWidth={1.75} />
      Sin conexión. Podés mirar, pero no guardar cambios hasta que vuelva internet.
    </div>
  );
}
