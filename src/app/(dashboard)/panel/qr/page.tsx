import { Suspense } from "react";
import { LoadingState } from "@/components/states/states";
import { publicEnv } from "@/lib/env";
import { qrSvg } from "@/lib/qr";
import { requireContext } from "@/modules/core/tenants/context";
import { PrintButton } from "./print-button";

export const metadata = { title: "Cartel QR" };

/** Cartel QR para la puerta (3.2). Se imprime en A4 o se muestra en pantalla. */
async function Poster({ searchParams }: { searchParams: PageProps<"/panel/qr">["searchParams"] }) {
  const ctx = await requireContext("/panel/qr");
  const sp = await searchParams;
  const branch = ctx.branches.find((b) => b.id === sp.sucursal) ?? ctx.branch;
  const url = `${publicEnv().NEXT_PUBLIC_SITE_URL}/b/${ctx.org.slug}?sucursal=${branch.id}`;
  const svg = await qrSvg(url);
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col items-center gap-6 p-4 lg:p-8">
      <section aria-label="Cartel QR" className="print-ticket flex w-full flex-col items-center gap-5 rounded-3xl bg-surface p-8 text-center text-text-main">
        <p className="text-label-lg uppercase tracking-wider text-primary">{ctx.org.name} · {branch.name}</p>
        <h1 className="font-display text-headline-lg uppercase">Escaneá el QR para sacar tu número</h1>
        <p className="text-body-lg text-text-muted">Sin app ni registro. Poné tu nombre y mirá tu turno desde el celular.</p>
        <div className="w-72 rounded-2xl border-4 border-primary p-2" dangerouslySetInnerHTML={{ __html: svg }} />
        <p className="text-body-md text-primary">{url.replace(/^https?:\/\//, "").split("?")[0]}</p>
        <p className="text-label-sm text-text-muted">Turnos por orden de llegada con Glød</p>
      </section>
      <PrintButton />
    </main>
  );
}

export default function Page({ searchParams }: PageProps<"/panel/qr">) {
  return (
    <Suspense fallback={<LoadingState className="p-6" />}>
      <Poster searchParams={searchParams} />
    </Suspense>
  );
}
