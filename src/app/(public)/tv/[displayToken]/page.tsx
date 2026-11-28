import { Suspense } from "react";
import { publicEnv } from "@/lib/env";
import { qrSvg } from "@/lib/qr";
import { createClient } from "@/lib/supabase/server";
import { displaySchema } from "@/modules/core/queue/public/display-schema";
import { TvBoard } from "@/modules/core/queue/public/tv-board";

export const metadata = { title: "Sala de espera" };

async function Tv({ params }: { params: PageProps<"/tv/[displayToken]">["params"] }) {
  const { displayToken } = await params;
  const supabase = await createClient();
  const { data } = await supabase.rpc("get_display_state", { _display_token: displayToken });
  if (!data) {
    return (
      <main className="flex min-h-dvh flex-1 flex-col items-center justify-center gap-4 bg-app-bg p-10 text-center">
        <h1 className="font-display text-display-kpi uppercase">Esta pantalla no está configurada</h1>
        <p className="text-body-lg text-on-blue-muted">Copiá el enlace de la TV desde Configuración → Sucursales.</p>
      </main>
    );
  }
  const state = displaySchema.parse(data);
  const url = `${publicEnv().NEXT_PUBLIC_SITE_URL}/b/${state.slug}`;
  return <TvBoard token={displayToken} initial={state} qrSvg={state.qr_enabled ? await qrSvg(url) : null} publicUrl={url} />;
}

export default function Page({ params }: PageProps<"/tv/[displayToken]">) {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-app-bg" />}>
      <Tv params={params} />
    </Suspense>
  );
}
