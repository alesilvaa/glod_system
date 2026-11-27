import type { ReactNode } from "react";
import { AlertTriangle, Inbox, Lock, WifiOff } from "lucide-react";
import { Button } from "@/components/ui/button";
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
        "flex flex-col items-center gap-3 rounded-2xl bg-surface p-8 text-center text-text-main",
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

/** Cargando: esqueleto con la forma final (nunca spinner de pantalla completa). */
export function LoadingState({ rows = 4, className }: { rows?: number; className?: string }) {
  return (
    <div className={cn("flex flex-col gap-3", className)} aria-busy="true" aria-label="Cargando">
      {Array.from({ length: rows }, (_, i) => (
        <Skeleton key={i} className="h-24 rounded-2xl bg-app-bg-elevated" />
      ))}
    </div>
  );
}

/** Sin conexión: banner fijo; las escrituras se deshabilitan. */
export function OfflineBanner() {
  return (
    <div role="status" className="flex items-center gap-2 bg-danger px-4 py-2 text-label-lg text-white">
      <WifiOff className="size-4" strokeWidth={1.75} />
      Sin conexión. Podés mirar, pero no guardar cambios hasta que vuelva internet.
    </div>
  );
}

/** Banner de prueba gratuita / cuenta vencida. */
export function TrialBanner({ daysLeft, expired = false }: { daysLeft: number; expired?: boolean }) {
  return (
    <div role="status" className="flex items-center justify-between gap-3 bg-app-bg-elevated px-4 py-2 text-label-lg">
      <span>
        {expired
          ? "Tu prueba terminó. Podés ver y exportar tus datos; para seguir cargando, elegí un plan."
          : `Te quedan ${daysLeft} ${daysLeft === 1 ? "día" : "días"} de prueba gratis.`}
      </span>
      <a href="/panel/plan" className="font-semibold underline underline-offset-4">
        Ver planes
      </a>
    </div>
  );
}
