import "server-only";

import QRCode from "qrcode";

/** QR en SVG (se genera en el servidor, sin servicios externos). */
export async function qrSvg(text: string): Promise<string> {
  return QRCode.toString(text, { type: "svg", margin: 1, errorCorrectionLevel: "M", color: { dark: "#0F172A", light: "#FFFFFF" } });
}
