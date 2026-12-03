import { CheckCircle2, TriangleAlert } from "lucide-react";
import { formatGs } from "@/lib/money";
import { cn } from "@/lib/utils";

/** Diferencia de un cierre, con texto e ícono (no solo color). */
export function DifferenceBadge({ value, className }: { value: number; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-label-sm whitespace-nowrap",
      value === 0 ? "bg-success-bg text-on-success-bg" : "bg-danger-bg text-on-danger-bg", className)}>
      {value === 0 ? <CheckCircle2 className="size-4" /> : <TriangleAlert className="size-4" />}
      {value === 0 ? "Sin diferencia" : `${value < 0 ? "Faltó" : "Sobró"} ${formatGs(Math.abs(value))}`}
    </span>
  );
}
