// Text measurement with a canvas 2D context (same fonts as the SVG, loaded before the first render).
import { FONT_STACK } from "./poster.js";

const ctx = document.createElement("canvas").getContext("2d");

export function measure(text, { size, family, weight }) {
  ctx.font = `${weight} ${size}px ${FONT_STACK[family]}`;
  return ctx.measureText(text).width;
}

/** Wait until every face used by the poster is loaded, so the first measurement is correct. */
export function loadFonts() {
  const faces = ['400 16px "Space Grotesk"', '700 16px "Space Grotesk"', '400 16px "JetBrains Mono"', '500 16px "JetBrains Mono"'];
  return Promise.all(faces.map((f) => document.fonts.load(f))).catch(() => {});
}
