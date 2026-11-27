import Link from "next/link";
import { Button } from "@/components/ui/button";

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
        <Button size="touch-lg" className="bg-surface text-primary hover:bg-surface-tint" nativeButton={false} render={<Link href="/empezar" />}>
          Empezar gratis
        </Button>
        <Button
          size="touch-lg"
          variant="outline"
          className="border-app-border bg-transparent text-on-app-bg hover:bg-app-bg-elevated hover:text-on-app-bg"
          nativeButton={false}
          render={<Link href="/ingresar" />}
        >
          Ingresar
        </Button>
      </div>
    </main>
  );
}
