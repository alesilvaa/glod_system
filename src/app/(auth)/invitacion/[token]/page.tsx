import { Suspense } from "react";
import { redirect } from "next/navigation";
import { LoadingState } from "@/components/states/states";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/server";
import { signOut } from "@/modules/core/tenants/actions";
import { AcceptInvitation } from "@/modules/core/tenants/components/accept-invitation";
import { AuthShell } from "@/modules/core/tenants/components/auth-shell";
import { getUser } from "@/modules/core/tenants/context";
import type { MemberRole } from "@/modules/core/tenants";

export const metadata = { title: "Invitación" };

type Info = { org_name: string; role: MemberRole; email: string; status: string; email_matches: boolean; needs_password: boolean } | null;

async function Invitation({ params }: { params: PageProps<"/invitacion/[token]">["params"] }) {
  const { token } = await params;
  const user = await getUser();
  if (!user) redirect(`/ingresar?next=${encodeURIComponent(`/invitacion/${token}`)}`);
  const supabase = await createClient();
  const { data } = await supabase.rpc("get_invitation", { _token: token });
  const info = data as Info;

  if (!info || info.status !== "pending") {
    const msg = info?.status === "accepted" ? "Esta invitación ya fue usada." : info?.status === "expired"
      ? "Esta invitación venció. Pedile al dueño que te mande otra." : "Esta invitación no existe o fue anulada.";
    return <p role="alert" className="rounded-xl bg-danger-bg px-4 py-3 text-body-md text-on-danger-bg">{msg}</p>;
  }
  if (!info.email_matches) {
    return (
      <div className="flex flex-col gap-4">
        <p className="text-body-md">Esta invitación es para <strong>{info.email}</strong>, pero entraste como <strong>{user.email}</strong>.</p>
        <form action={signOut}><Button type="submit" size="touch-lg" className="w-full">Salir y entrar con el otro correo</Button></form>
      </div>
    );
  }
  return <AcceptInvitation token={token} orgName={info.org_name} role={info.role} needsPassword={info.needs_password} />;
}

export default function Page({ params }: PageProps<"/invitacion/[token]">) {
  return (
    <AuthShell eyebrow="Invitación" title="Bienvenido al equipo">
      <Suspense fallback={<LoadingState rows={1} surface="light" label="Verificando tu invitación…" />}>
        <Invitation params={params} />
      </Suspense>
    </AuthShell>
  );
}
