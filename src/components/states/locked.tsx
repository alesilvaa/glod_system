import Link from "next/link";
import { Lock } from "lucide-react";
import { cn } from "@/lib/utils";

/** Función que no está en el plan: se ve con candado y el plan que la trae (nunca desaparece sin explicación). */
export function LockedFeature({ title, description, plan = "Pro", isOwner, className }: {
  title: string;
  description?: string;
  plan?: "Pro" | "Multi";
  isOwner: boolean;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col items-center gap-3 rounded-2xl bg-surface p-8 text-center text-text-main", className)}>
      <span className="flex size-12 items-center justify-center rounded-full bg-surface-tint text-primary"><Lock className="size-6" strokeWidth={1.75} /></span>
      <h2 className="text-headline-sm">{title}</h2>
      <p className="rounded-full bg-info-bg px-3 py-1 text-label-sm text-on-info-bg">Disponible en el plan {plan}</p>
      {description ? <p className="max-w-sm text-body-md text-text-muted">{description}</p> : null}
      {isOwner ? (
        <Link href="/panel/plan" className="flex h-12 items-center rounded-xl bg-primary px-5 text-body-md text-primary-foreground">Ver planes</Link>
      ) : (
        <p className="text-label-lg text-text-muted">Pedile al dueño que mejore el plan.</p>
      )}
    </div>
  );
}

/** Insignia chica para botones y pestañas bloqueadas. */
export function LockBadge({ plan = "Pro" }: { plan?: "Pro" | "Multi" }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-info-bg px-2 py-0.5 text-label-sm text-on-info-bg">
      <Lock className="size-3" /> {plan}
    </span>
  );
}
