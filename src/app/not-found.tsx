import Link from "next/link";

export default function NotFound() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-app-bg p-6 text-center">
      <h1 className="font-display text-headline-lg uppercase">No encontramos esta página</h1>
      <Link href="/" className="text-body-lg underline underline-offset-4">
        Volver al inicio
      </Link>
    </main>
  );
}
