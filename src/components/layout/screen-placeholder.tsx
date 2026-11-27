/** Marcador temporal de pantalla: se reemplaza al implementar la rebanada indicada. */
export function ScreenPlaceholder({
  id,
  title,
  slice,
  role,
}: {
  id: string;
  title: string;
  slice: string;
  role: string;
}) {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-app-bg p-6">
      <section className="w-full max-w-md rounded-2xl bg-surface p-6 text-text-main">
        <p className="text-label-sm uppercase tracking-wide text-text-muted">
          Pantalla {id} · {slice}
        </p>
        <h1 className="mt-1 font-display text-headline-lg uppercase">{title}</h1>
        <p className="mt-2 text-body-md text-text-muted">Para: {role}. Todavía no implementada.</p>
      </section>
    </main>
  );
}
