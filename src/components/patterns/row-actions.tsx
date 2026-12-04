"use client";

import { MoreHorizontal, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";

export type RowAction = {
  label: string;
  icon?: LucideIcon;
  onSelect: () => void;
  /** Rojo y separado del resto (anular, desactivar…). */
  destructive?: boolean;
  disabled?: boolean;
  hidden?: boolean;
};

/** Menú "⋯" de una fila: las acciones que no son la principal (la principal es tocar la fila). */
export function RowActions({ label, actions }: { label: string; actions: RowAction[] }) {
  const visible = actions.filter((a) => !a.hidden);
  if (visible.length === 0) return null;
  const normal = visible.filter((a) => !a.destructive);
  const danger = visible.filter((a) => a.destructive);
  const item = (a: RowAction) => (
    <DropdownMenuItem key={a.label} disabled={a.disabled} variant={a.destructive ? "destructive" : "default"}
      className="min-h-11 px-3 text-body-md" onClick={a.onSelect}>
      {a.icon ? <a.icon strokeWidth={1.75} /> : null} {a.label}
    </DropdownMenuItem>
  );
  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button variant="ghost" size="icon-touch" aria-label={`Acciones: ${label}`} data-row-ignore />}>
        <MoreHorizontal strokeWidth={1.75} />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        {normal.map(item)}
        {normal.length && danger.length ? <DropdownMenuSeparator /> : null}
        {danger.map(item)}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
