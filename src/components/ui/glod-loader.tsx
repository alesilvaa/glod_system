import { useId } from "react";
import { cn } from "@/lib/utils";

type SpinnerSize = "xs" | "sm" | "md" | "lg";
type SpinnerTone = "default" | "on-primary" | "on-dark";

const SPINNER_DIMENSIONS: Record<SpinnerSize, { className: string; fast?: boolean }> = {
  xs: { className: "h-[18px] w-[10px]", fast: true },
  sm: { className: "h-6 w-[14px]", fast: true },
  md: { className: "h-10 w-[22px]" },
  lg: { className: "h-14 w-[30px]" },
};

const HELIX_CYCLES = [-20, 0, 20, 40, 60] as const;

/**
 * Poste de barbería animado en SVG con hélice continua y esfera cálida (Glød).
 * Funciona en Server y Client Components sin JavaScript extra.
 */
export function BarberPoleSpinner({
  size = "sm",
  tone = "default",
  className,
}: {
  size?: SpinnerSize;
  tone?: SpinnerTone;
  className?: string;
}) {
  const uid = useId().replace(/:/g, "");
  const clipId = `glod-pole-clip-${uid}`;
  const glassId = `glod-pole-glass-${uid}`;
  const capId = `glod-pole-cap-${uid}`;
  const orbId = `glod-pole-orb-${uid}`;

  const { className: dimClass, fast } = SPINNER_DIMENSIONS[size];
  const blueStripe = tone === "on-primary" ? "#0f296b" : "#1d4ed8";
  const redStripe = tone === "on-primary" ? "#f87171" : "#dc2626";
  const borderStroke = tone === "on-dark" || tone === "on-primary" ? "rgba(255,255,255,0.45)" : "rgba(15,41,107,0.28)";

  return (
    <svg
      viewBox="0 0 32 62"
      fill="none"
      aria-hidden="true"
      className={cn("shrink-0 overflow-visible", dimClass, className)}
    >
      <defs>
        <clipPath id={clipId}>
          <rect x="8.5" y="16.5" width="15" height="31" rx="2" />
        </clipPath>

        {/* Iluminación cilíndrica del vidrio */}
        <linearGradient id={glassId} x1="8.5" y1="0" x2="23.5" y2="0" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0b1736" stopOpacity="0.34" />
          <stop offset="24%" stopColor="#ffffff" stopOpacity="0.46" />
          <stop offset="46%" stopColor="#ffffff" stopOpacity="0.06" />
          <stop offset="78%" stopColor="#0b1736" stopOpacity="0.08" />
          <stop offset="100%" stopColor="#0b1736" stopOpacity="0.38" />
        </linearGradient>

        {/* Acabado metálico cromado en las tapas */}
        <linearGradient id={capId} x1="5" y1="0" x2="27" y2="0" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={tone === "on-primary" ? "#cbd5e1" : "#1e293b"} />
          <stop offset="32%" stopColor={tone === "on-primary" ? "#ffffff" : "#94a3b8"} />
          <stop offset="56%" stopColor={tone === "on-primary" ? "#e2e8f0" : "#475569"} />
          <stop offset="100%" stopColor={tone === "on-primary" ? "#94a3b8" : "#0f172a"} />
        </linearGradient>

        {/* Esfera superior con brillo cálido Glød */}
        <radialGradient id={orbId} cx="38%" cy="32%" r="65%">
          <stop offset="0%" stopColor="#fffdf5" />
          <stop offset="55%" stopColor="#f9d487" />
          <stop offset="100%" stopColor="#d9a441" />
        </radialGradient>
      </defs>

      {/* Halo cálido alrededor de la esfera superior */}
      <circle
        cx="16"
        cy="7.5"
        r="7.2"
        fill="#f9d487"
        fillOpacity={tone === "on-dark" || tone === "on-primary" ? "0.32" : "0.24"}
        className="glod-orb-glow"
      />

      {/* Esfera superior */}
      <circle cx="16" cy="7.5" r="4.8" fill={`url(#${orbId})`} />
      <circle cx="14.4" cy="5.8" r="1.2" fill="#ffffff" fillOpacity="0.85" />

      {/* Tapa superior */}
      <rect x="6.5" y="11.8" width="19" height="3.2" rx="1.6" fill={`url(#${capId})`} />
      <rect x="8" y="14.6" width="16" height="2.2" rx="0.9" fill={`url(#${capId})`} />

      {/* Cilindro de vidrio con hélice girando */}
      <g clipPath={`url(#${clipId})`}>
        <rect x="8.5" y="16.5" width="15" height="31" fill="#ffffff" />
        <g className={fast ? "glod-pole-helix-fast" : "glod-pole-helix"}>
          {HELIX_CYCLES.map((y) => (
            <g key={y}>
              <path
                d={`M 6 ${y} L 26 ${y - 7.5} L 26 ${y - 2.5} L 6 ${y + 5} Z`}
                fill={redStripe}
              />
              <path
                d={`M 6 ${y + 10} L 26 ${y + 2.5} L 26 ${y + 7.5} L 6 ${y + 15} Z`}
                fill={blueStripe}
              />
            </g>
          ))}
        </g>
        <rect x="8.5" y="16.5" width="15" height="31" fill={`url(#${glassId})`} />
      </g>

      {/* Borde sutil del tubo */}
      <rect x="8.5" y="16.5" width="15" height="31" rx="2" stroke={borderStroke} strokeWidth="0.9" />

      {/* Tapa inferior */}
      <rect x="8" y="47.2" width="16" height="2.2" rx="0.9" fill={`url(#${capId})`} />
      <rect x="6.5" y="49" width="19" height="3.4" rx="1.7" fill={`url(#${capId})`} />
      <path d="M10.5 52.4 C10.5 56.2 21.5 56.2 21.5 52.4 Z" fill={`url(#${capId})`} />
    </svg>
  );
}

/**
 * Loader de marca Glød para transiciones de sección, demo interactiva y pantallas protegidas.
 */
export function GlodLoader({
  label = "Preparando tu barbería…",
  surface = "blue",
  compact = false,
  className,
}: {
  label?: string;
  surface?: "blue" | "light";
  compact?: boolean;
  className?: string;
}) {
  const isLight = surface === "light";

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={label}
      className={cn(
        "glod-enter flex flex-col items-center justify-center text-center",
        compact ? "gap-3 py-6" : "min-h-[260px] gap-4 py-12",
        isLight ? "text-text-main" : "text-on-app-bg",
        className,
      )}
    >
      <div className="relative flex items-center justify-center">
        <span
          aria-hidden
          className={cn(
            "glod-halo-pulse absolute rounded-full blur-xl",
            compact ? "size-16" : "size-20",
            isLight ? "bg-primary/15" : "bg-[#f9d487]/20",
          )}
        />
        <div
          className={cn(
            "relative flex items-center justify-center rounded-2xl border shadow-sm",
            compact ? "size-14" : "size-18",
            isLight
              ? "border-border-subtle bg-surface shadow-[0_12px_30px_-14px_rgba(15,41,107,0.22)]"
              : "border-app-border bg-app-bg-elevated/90 shadow-[0_14px_34px_-12px_rgba(4,12,38,0.55)]",
          )}
        >
          <BarberPoleSpinner size={compact ? "md" : "lg"} tone={isLight ? "default" : "on-dark"} />
        </div>
      </div>

      <div className="flex flex-col items-center gap-1.5">
        <span className="font-display text-headline-md font-bold tracking-[0.12em] uppercase">GLØD</span>
        <span className={cn("text-label-lg", isLight ? "text-text-muted" : "text-on-blue-muted")}>{label}</span>
      </div>

      <div
        aria-hidden
        className={cn(
          "h-1.5 overflow-hidden rounded-full",
          compact ? "w-28" : "w-36",
          isLight ? "bg-border-subtle" : "bg-app-bg-elevated",
        )}
      >
        <div className="glod-pole-bar h-full w-full opacity-90" />
      </div>
    </div>
  );
}
