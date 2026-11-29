import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, LogOut } from "lucide-react";
import { GlodMark } from "@/components/layout/glod-mark";
import { LoadingState } from "@/components/states/states";
import { Button } from "@/components/ui/button";
import { signOut } from "@/modules/core/tenants/actions";
import { AccountView } from "@/modules/core/tenants/components/account-view";
import { getContext, getUser, listAccess } from "@/modules/core/tenants/context";
import { homeFor } from "@/modules/core/tenants";

export const metadata = { title: "Mi cuenta" };

async function Account() {
  const user = await getUser();
  if (!user) redirect("/ingresar?next=/cuenta");
  const [orgs, ctx] = await Promise.all([listAccess(), getContext()]);
  return (
    <>
      <Link href={ctx ? homeFor(ctx.role) : "/elegir-sucursal"} className="flex items-center gap-2 self-start text-label-lg text-on-blue-muted hover:text-on-app-bg">
        <ArrowLeft className="size-4" /> Volver
      </Link>
      <h1 className="font-display text-headline-lg uppercase">Mi cuenta</h1>
      <AccountView name={user.name} email={user.email} hasPassword={user.hasPassword} orgs={orgs} />
    </>
  );
}

export default function Page() {
  return (
    <div className="flex min-h-dvh flex-1 flex-col bg-app-bg">
      <header className="flex items-center justify-between border-b border-app-border bg-app-bg-elevated px-4 py-3">
        <GlodMark />
        <form action={signOut}>
          <Button type="submit" variant="ghost" size="touch" className="text-on-app-bg hover:bg-app-border hover:text-on-app-bg"><LogOut /> Salir</Button>
        </form>
      </header>
      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-4 p-4 lg:p-8">
        <Suspense fallback={<LoadingState rows={3} />}>
          <Account />
        </Suspense>
      </main>
    </div>
  );
}
