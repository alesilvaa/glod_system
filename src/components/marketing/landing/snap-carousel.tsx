"use client";

import { Children, useEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * Celular: carrusel horizontal con scroll-snap y puntos. Tablet/escritorio: grilla (CSS).
 * Los hijos se arman en el servidor; sin JavaScript se puede deslizar igual.
 */
export function SnapCarousel({ children, labels, className, label }: {
  children: ReactNode; labels: string[]; className?: string; label: string;
}) {
  const ref = useRef<HTMLUListElement>(null);
  const [active, setActive] = useState(0);

  useEffect(() => {
    const list = ref.current;
    if (!list) return;
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (e.isIntersecting) setActive(Number((e.target as HTMLElement).dataset.i));
      },
      { root: list, threshold: 0.6 },
    );
    list.querySelectorAll<HTMLElement>(":scope > li").forEach((li) => io.observe(li));
    return () => io.disconnect();
  }, []);

  const go = (i: number) => {
    const li = ref.current?.children[i] as HTMLElement | undefined;
    li?.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "start" });
  };

  return (
    <div className="flex flex-col gap-2">
      <ul ref={ref} className={cn("gl-snap", className)} aria-label={label}>
        {Children.toArray(children).map((child, i) => <li key={i} data-i={i} className="flex">{child}</li>)}
      </ul>
      <div className="gl-dots">
        {labels.map((l, i) => (
          <button key={l} type="button" aria-label={`Ver ${l}`} aria-current={i === active} onClick={() => go(i)}>
            <span />
          </button>
        ))}
      </div>
    </div>
  );
}
