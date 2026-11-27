import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export default function HomePage() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-8 bg-app-bg p-6 text-center">
      <div className="flex flex-col items-center gap-3">
        <span className="font-display text-display-kpi uppercase">Glød</span>
        <h1 className="max-w-xl font-display text-headline-lg uppercase">
          La fila de tu barbería, el cobro y la caja en un solo lugar
        </h1>
        <p className="max-w-md text-body-lg text-on-blue-muted">
          Tus clientes sacan número, vos llamás al siguiente y cobrás en dos toques. Probalo 10 días gratis, sin tarjeta.
        </p>
      </div>
      <div className="flex flex-wrap justify-center gap-3">
        <Link href="/empezar" className={cn(buttonVariants({ size: "touch-lg" }), "bg-surface text-primary hover:bg-surface-tint")}>
          Empezar gratis
        </Link>
        <Link
          href="/ingresar"
          className={cn(buttonVariants({ size: "touch-lg", variant: "outline" }), "border-app-border bg-transparent text-on-app-bg hover:bg-app-bg-elevated hover:text-on-app-bg")}
        >
          Ingresar
        </Link>
      </div>
    </main>
  );
}
