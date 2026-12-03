"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { CircleCheck } from "lucide-react";
import { GlodLoader } from "@/components/ui/glod-loader";
import "./queue-demo.css";

function DemoLoader() {
  return (
    <div className="tour-loading">
      <GlodLoader compact label="Preparando el turno 18…" />
    </div>
  );
}

const Workbench = dynamic(() => import("./qr-flow-showcase").then((mod) => mod.QrFlowShowcase), {
  ssr: false, loading: DemoLoader,
});

export function DemoSection({ qrSvg, publicUrl }: { qrSvg: string; publicUrl: string }) {
  const section = useRef<HTMLElement>(null);
  const [nearby, setNearby] = useState(false);
  useEffect(() => {
    const node = section.current;
    if (!node || !("IntersectionObserver" in window)) {
      setNearby(true);
      return;
    }
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        setNearby(true);
        observer.disconnect();
      }
    }, { rootMargin: "300px" });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return (
    <section ref={section} id="como-funciona" className="glod-queue" aria-labelledby="flow-title">
      <div className="glod-queue-inner glod-container">
        <header className="glod-queue-copy">
          <div>
            <p className="glod-eyebrow"><span aria-hidden /> Experiencia del cliente</p>
            <h2 id="flow-title">Cada cliente sabe <em>cuándo le toca.</em></h2>
          </div>
          <div>
            <p>Probá un turno con Carlos. Sacá el 18, llamalo al sillón de Diego y mirá cómo queda registrado el corte al cobrar.</p>
            <ul className="glod-queue-benefits" aria-label="Para tus clientes">
              <li><CircleCheck aria-hidden /> Sin descargar una app</li>
              <li><CircleCheck aria-hidden /> Sin crear una cuenta</li>
            </ul>
          </div>
        </header>
        {nearby ? <Workbench qrSvg={qrSvg} publicUrl={publicUrl} /> : <DemoLoader />}
        <noscript><a href="#video-demo">Ver la demostración en video</a></noscript>
      </div>
    </section>
  );
}
