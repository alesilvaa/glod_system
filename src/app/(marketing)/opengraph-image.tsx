import { ImageResponse } from "next/og";

export const alt = "Glød: del «¿quién sigue?» al cierre de caja. Turnos, cobro y caja para barberías.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const stripes = "repeating-linear-gradient(135deg, #D52B1E 0 24px, #FFFFFF 24px 48px, #1D4ED8 48px 72px, #FFFFFF 72px 96px)";

/** Barlow Condensed 700 en TTF (ImageResponse no lee woff2). Si no hay red, usa la letra por defecto. */
async function barlow(): Promise<ArrayBuffer | null> {
  try {
    const css = await (await fetch("https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@700")).text();
    const url = css.match(/src: url\((.+?)\) format\('(?:opentype|truetype)'\)/)?.[1];
    return url ? await (await fetch(url)).arrayBuffer() : null;
  } catch {
    return null;
  }
}

/** Imagen para compartir (1200 × 630): marca, titular y el #18. */
export default async function Image() {
  const font = await barlow();
  const display = font ? { fontFamily: "Barlow Condensed", textTransform: "uppercase" as const } : { fontWeight: 800 };
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", background: "#0F296B", color: "#fff" }}>
        <div style={{ height: 18, width: "100%", background: stripes }} />
        <div style={{ flex: 1, display: "flex", alignItems: "center", padding: "0 72px", gap: 48 }}>
          <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 28 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
              <div style={{ width: 22, height: 56, borderRadius: 11, border: "3px solid #fff", background: stripes }} />
              <div style={{ fontSize: 60, ...display, textTransform: "none" }}>Glød</div>
            </div>
            <div style={{ fontSize: font ? 96 : 76, lineHeight: 1, display: "flex", flexDirection: "column", ...display }}>
              <span style={{ color: "#7DD3FC" }}>Del «¿quién sigue?»</span>
              <span>al cierre de caja.</span>
            </div>
            <div style={{ fontSize: 30, color: "#CBD5E1" }}>Turnos, cobro y caja para barberías · Probá gratis 10 días</div>
          </div>
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", background: "#fff", borderRadius: 28, padding: "20px 20px 28px" }}>
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", background: "#1D4ED8", borderRadius: 20, padding: "12px 36px 18px" }}>
              <div style={{ fontSize: 24, letterSpacing: 3, opacity: 0.9 }}>TURNO</div>
              <div style={{ fontSize: 160, lineHeight: 1, ...display }}>#18</div>
            </div>
            <div style={{ marginTop: 16, fontSize: 28, fontWeight: 700, color: "#0F296B" }}>Pasá al sillón 2</div>
          </div>
        </div>
      </div>
    ),
    { ...size, fonts: font ? [{ name: "Barlow Condensed", data: font, weight: 700, style: "normal" }] : undefined },
  );
}
