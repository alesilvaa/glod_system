import { Suspense } from "react";
import { LoadingState } from "@/components/states/states";
import { TurnTracker } from "@/modules/core/queue/public/turn-tracker";

export const metadata = { title: "Tu turno" };

async function Tracker({ params }: { params: PageProps<"/fila/[token]">["params"] }) {
  const { token } = await params;
  return <TurnTracker token={token} />;
}

export default function Page({ params }: PageProps<"/fila/[token]">) {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-1 flex-col p-4">
      <Suspense fallback={<LoadingState rows={2} />}>
        <Tracker params={params} />
      </Suspense>
    </main>
  );
}
