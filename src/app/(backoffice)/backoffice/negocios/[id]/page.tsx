import { Suspense } from "react";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { z } from "zod";
import { EmptyState, ForbiddenState, LoadingState } from "@/components/states/states";
import { getPlans } from "@/modules/platform/billing/queries";
import { adminClient } from "../../guard";
import { orgDetailSchema } from "../../schema";
import { OrgDetailView } from "./org-detail";

export const metadata = { title: "Ficha del negocio" };

async function Detail({ params }: { params: PageProps<"/backoffice/negocios/[id]">["params"] }) {
  const { id } = await params;
  const supabase = await adminClient("/backoffice");
  if (!supabase) return <ForbiddenState className="mx-auto max-w-md" title="Solo para el equipo de Glød" description="Esta sección es interna." />;
  const notFound = <EmptyState className="mx-auto max-w-md" title="Ese negocio no existe" description="Volvé a la lista y elegí otro." />;
  if (!z.guid().safeParse(id).success) return notFound;
  const [{ data, error }, plans] = await Promise.all([supabase.rpc("bo_org_detail", { _org: id }), getPlans()]);
  if (error) throw error;
  if (!data) return notFound;
  return <OrgDetailView org={orgDetailSchema.parse(data)} plans={plans.map((p) => ({ code: p.code, name: p.name, priceGs: p.priceGs }))} />;
}

export default function Page({ params }: PageProps<"/backoffice/negocios/[id]">) {
  return (
    <>
      <Link href="/backoffice/negocios" className="-my-2 flex h-12 items-center gap-1 self-start text-label-lg text-on-blue-muted hover:text-on-app-bg">
        <ChevronLeft className="size-4" /> Volver a negocios
      </Link>
      <Suspense fallback={<LoadingState />}>
        <Detail params={params} />
      </Suspense>
    </>
  );
}
