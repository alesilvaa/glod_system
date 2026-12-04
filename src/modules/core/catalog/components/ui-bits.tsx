"use client";

import type { ReactNode } from "react";
export { MoneyInput } from "@/components/money-input";
import { Label } from "@/components/ui/label";

export function FormField({ id, label, error, hint, children }: {
  id: string;
  label: string;
  error?: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id} className="text-label-lg">{label}</Label>
      {children}
      {error ? <p className="text-label-sm text-danger">{error}</p> : hint ? <p className="text-label-sm text-text-muted">{hint}</p> : null}
    </div>
  );
}

export const inputClass = "h-12 rounded-xl bg-surface-tint px-4 text-body-md";

export function Initials({ name, url, size = 48 }: { name: string; url: string | null; size?: number }) {
  const initials = name.split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase();
  return url ? (
    // eslint-disable-next-line @next/next/no-img-element -- fotos de Storage, tamaño chico
    <img src={url} alt="" width={size} height={size} className="shrink-0 rounded-full object-cover" style={{ width: size, height: size }} />
  ) : (
    <span aria-hidden className="flex shrink-0 items-center justify-center rounded-full bg-info-bg font-display text-headline-sm text-on-info-bg"
      style={{ width: size, height: size }}>
      {initials}
    </span>
  );
}
