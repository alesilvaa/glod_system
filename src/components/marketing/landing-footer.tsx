import Link from "next/link";
import { GlodMark } from "@/components/layout/glod-mark";

/** Footer para las páginas de marketing. */
export function LandingFooter() {
  return (
    <footer className="border-t border-app-border">
      <div className="mx-auto grid max-w-[1200px] gap-8 px-6 py-12 sm:grid-cols-2 lg:grid-cols-4 lg:px-10">
        {/* Marca */}
        <div className="flex flex-col gap-3 sm:col-span-2 lg:col-span-1">
          <GlodMark subtitle="Gestión para barberías" />
          <p className="text-label-lg text-on-blue-muted">
            Un producto de{" "}
            <a
              href="https://www.manageopy.com"
              target="_blank"
              rel="noopener noreferrer"
              className="underline underline-offset-2 hover:text-on-app-bg"
            >
              Manageopy
            </a>
          </p>
        </div>

        {/* Producto */}
        <div className="flex flex-col gap-3">
          <h3 className="text-label-lg font-semibold uppercase tracking-wider">Producto</h3>
          <nav className="flex flex-col gap-2 text-body-md text-on-blue-muted">
            <Link href="/planes" className="hover:text-on-app-bg">Planes y precios</Link>
            <Link href="/ingresar" className="hover:text-on-app-bg">Iniciar sesión</Link>
            <Link href="/empezar" className="hover:text-on-app-bg">Crear cuenta</Link>
          </nav>
        </div>

        {/* Contacto */}
        <div className="flex flex-col gap-3">
          <h3 className="text-label-lg font-semibold uppercase tracking-wider">Contacto</h3>
          <nav className="flex flex-col gap-2 text-body-md text-on-blue-muted">
            <a
              href="https://www.manageopy.com"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-on-app-bg"
            >
              manageopy.com
            </a>
          </nav>
        </div>

        {/* Legal */}
        <div className="flex flex-col gap-3">
          <h3 className="text-label-lg font-semibold uppercase tracking-wider">Legal</h3>
          <nav className="flex flex-col gap-2 text-body-md text-on-blue-muted">
            <span>Términos de servicio</span>
            <span>Privacidad</span>
          </nav>
        </div>
      </div>

      <div className="border-t border-app-border px-6 py-6 text-center text-label-sm text-on-blue-muted lg:px-10">
        © {new Date().getFullYear()} Manageopy. Todos los derechos reservados. Hecho en Paraguay 🇵🇾
      </div>
    </footer>
  );
}
