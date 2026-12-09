"use client";

import { useEffect, useState } from "react";

/** La tele simulada anuncia el llamado a lectores de pantalla (aria-live), como la tele real. */
export function HeroAnnouncer() {
  const [text, setText] = useState("");
  useEffect(() => {
    const t = setTimeout(() => setText("Tele de la sala: turno 18, Carlos, pasá al sillón 2."), 3000);
    return () => clearTimeout(t);
  }, []);
  return <p className="sr-only" aria-live="polite">{text}</p>;
}
