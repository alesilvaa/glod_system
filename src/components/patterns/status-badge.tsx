import { cn } from "@/lib/utils";

export type StatusTone = "success" | "danger" | "info" | "neutral";

const TONE: Record<StatusTone, { chip: string; dot: string }> = {
  success: { chip: "bg-success-bg text-on-success-bg", dot: "bg-success" },
  danger: { chip: "bg-danger-bg text-on-danger-bg", dot: "bg-danger" },
  info: { chip: "bg-info-bg text-on-info-bg", dot: "bg-info" },
  neutral: { chip: "bg-neutral-bg text-on-neutral-bg", dot: "bg-neutral-status" },
};

/** Estado de un registro: punto + texto (nunca solo color). */
export function StatusBadge({ tone, children, className }: { tone: StatusTone; children: React.ReactNode; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-label-sm whitespace-nowrap", TONE[tone].chip, className)}>
      <span aria-hidden className={cn("size-1.5 rounded-full", TONE[tone].dot)} />
      {children}
    </span>
  );
}
