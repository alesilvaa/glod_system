/** Marca Glød: poste de barbería + nombre. */
export function GlodMark({ subtitle }: { subtitle?: string }) {
  return (
    <div className="flex items-center gap-3">
      <span
        aria-hidden
        className="h-9 w-2 rounded-full bg-[repeating-linear-gradient(135deg,#ef4444_0_5px,#fff_5px_10px,#1d4ed8_10px_15px,#fff_15px_20px)]"
      />
      <div className="leading-tight">
        <span className="font-display text-headline-md tracking-wide">Glød</span>
        {subtitle ? <p className="text-label-sm text-on-blue-muted">{subtitle}</p> : null}
      </div>
    </div>
  );
}
