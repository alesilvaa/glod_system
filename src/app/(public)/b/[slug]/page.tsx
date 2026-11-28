import { Suspense } from "react";
import Link from "next/link";
import { cookies } from "next/headers";
import { Users } from "lucide-react";
import { GlodMark } from "@/components/layout/glod-mark";
import { EmptyState, LoadingState } from "@/components/states/states";
import { formatWait } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";
import { turnCookie } from "@/modules/core/queue/public/cookies";
import { TakeNumberForm, type PublicBranch } from "@/modules/core/queue/public/take-number-form";

type Info = { org_name: string; slug: string; open: boolean; branches: PublicBranch[] } | null;

export async function generateMetadata({ params }: PageProps<"/b/[slug]">) {
  const { slug } = await params;
  return { title: `Sacá tu número · ${slug}` };
}

async function TakeNumber({ params, searchParams }: { params: PageProps<"/b/[slug]">["params"]; searchParams: PageProps<"/b/[slug]">["searchParams"] }) {
  const [{ slug }, sp] = await Promise.all([params, searchParams]);
  const supabase = await createClient();
  const { data } = await supabase.rpc("get_public_branch", { _slug: slug });
  const info = data as Info;
  if (!info) return <EmptyState title="No encontramos ese local" description="Revisá la dirección o preguntá en el mostrador." />;

  const branches = info.branches.filter((b) => b.qr_enabled);
  const preferred = typeof sp.sucursal === "string" ? sp.sucursal : null;
  const initial = branches.find((b) => b.id === preferred) ?? branches[0];

  // ¿Ya sacó número hoy en este local?
  const jar = await cookies();
  let current: { token: string; ticket: number } | null = null;
  for (const b of info.branches) {
    const token = jar.get(turnCookie(b.id))?.value;
    if (!token) continue;
    const { data: st } = await supabase.rpc("get_visit_status", { _token: token });
    const s = st as { status: string; ticket_no: number } | null;
    if (s && (s.status === "waiting" || s.status === "called")) current = { token, ticket: s.ticket_no };
  }

  return (
    <>
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-label-sm uppercase tracking-wider text-on-blue-muted">Turnos por orden de llegada · Sin registro</p>
          <h1 className="font-display text-headline-lg uppercase">{info.org_name}</h1>
        </div>
        {current ? (
          <Link href={`/fila/${current.token}`} className="rounded-xl bg-surface px-4 py-2 text-label-lg text-primary">Mi turno #{current.ticket}</Link>
        ) : null}
      </header>
      {!info.open || branches.length === 0 ? (
        <EmptyState title="Ahora no estamos dando números por QR" description="Pedí tu número en el mostrador. ¡Gracias!" />
      ) : (
        <>
          <section className="flex items-center gap-3 rounded-2xl bg-surface p-4 text-text-main" aria-label="Fila ahora">
            <span className="flex size-12 items-center justify-center rounded-full bg-surface-tint text-primary"><Users className="size-6" /></span>
            <div className="flex-1">
              <p className="text-body-lg">{initial.waiting} {initial.waiting === 1 ? "persona" : "personas"} en espera</p>
              <p className="text-label-sm text-text-muted">Espera {formatWait(initial.wait_min)}</p>
            </div>
            <span className="rounded-full bg-success-bg px-3 py-1 text-label-sm text-on-success-bg">Abierto</span>
          </section>
          <section className="rounded-2xl bg-surface p-5 text-text-main">
            <TakeNumberForm slug={info.slug} branches={branches} initialBranchId={initial.id} />
          </section>
        </>
      )}
    </>
  );
}

export default function Page({ params, searchParams }: PageProps<"/b/[slug]">) {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-1 flex-col gap-5 p-4">
      <GlodMark />
      <Suspense fallback={<LoadingState rows={2} />}>
        <TakeNumber params={params} searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
