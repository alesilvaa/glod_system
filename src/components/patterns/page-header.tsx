import type { ReactNode } from "react";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";

/**
 * Encabezado de página: título, una línea de contexto y, a la derecha, la acción principal
 * (una sola por pantalla) y las secundarias. Sobre el fondo azul.
 */
export function PageHeader({ title, description, actions, back }: {
  title: string;
  description?: ReactNode;
  actions?: ReactNode;
  back?: { href: string; label: string };
}) {
  return (
    <header className="flex flex-col gap-2">
      {back ? (
        <Link href={back.href} className="-my-2 flex h-12 items-center gap-1 self-start text-label-lg text-on-blue-muted hover:text-on-app-bg">
          <ChevronLeft className="size-4" /> {back.label}
        </Link>
      ) : null}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className="font-display text-headline-lg uppercase">{title}</h1>
          {description ? <p className="text-body-md text-on-blue-muted">{description}</p> : null}
        </div>
        {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
      </div>
    </header>
  );
}
