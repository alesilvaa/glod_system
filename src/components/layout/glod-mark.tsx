import Image from "next/image";

export function GlodMark({ subtitle }: { subtitle?: string }) {
  return (
    <div className="flex items-center gap-2.5">
      <Image
        src="/glod-barber-pole.webp"
        alt=""
        width={15}
        height={35}
        unoptimized
        className="glod-mark-sign h-9 w-auto shrink-0 object-contain"
      />
      <div className="leading-tight">
        <span className="glod-mark-name font-display text-headline-md font-bold tracking-wide uppercase">Glød</span>
        {subtitle ? <p className="text-label-sm text-on-blue-muted">{subtitle}</p> : null}
      </div>
    </div>
  );
}
