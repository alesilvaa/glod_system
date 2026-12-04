"use client";

import { useSyncExternalStore } from "react";

/** Coincide con una media query. En el servidor (y en el primer render) devuelve `serverValue`. */
export function useMediaQuery(query: string, serverValue: boolean): boolean {
  return useSyncExternalStore(
    (cb) => {
      const mq = window.matchMedia(query);
      mq.addEventListener("change", cb);
      return () => mq.removeEventListener("change", cb);
    },
    () => window.matchMedia(query).matches,
    () => serverValue,
  );
}

/** ≥ 640 px: ventanas centradas y paneles al costado. Debajo, hojas que suben desde abajo. */
export const useIsWide = () => useMediaQuery("(min-width: 640px)", true);
