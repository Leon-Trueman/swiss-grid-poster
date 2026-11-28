// Export: SVG (fonts embedded) and PNG (the same SVG drawn onto a canvas).
// Fonts are embedded as base64 @font-face rules, so the exported file looks the same on a machine
// without Space Grotesk / JetBrains Mono, and so the browser can rasterize it to PNG
// (an SVG drawn as an image cannot load external fonts).
import sg400 from "@fontsource/space-grotesk/files/space-grotesk-latin-400-normal.woff2?url";
import sg700 from "@fontsource/space-grotesk/files/space-grotesk-latin-700-normal.woff2?url";
import jb400 from "@fontsource/jetbrains-mono/files/jetbrains-mono-latin-400-normal.woff2?url";
import jb500 from "@fontsource/jetbrains-mono/files/jetbrains-mono-latin-500-normal.woff2?url";
import { POSTER } from "./layout.js";
import { renderSvg } from "./poster.js";

const FACES = [
  { family: "Space Grotesk", weight: 400, url: sg400 },
  { family: "Space Grotesk", weight: 700, url: sg700 },
  { family: "JetBrains Mono", weight: 400, url: jb400 },
  { family: "JetBrains Mono", weight: 500, url: jb500 },
];

let fontCssPromise = null;
function fontCss() {
  fontCssPromise ??= Promise.all(
    FACES.map(async (f) => {
      const buf = new Uint8Array(await (await fetch(f.url)).arrayBuffer());
      let bin = "";
      for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
      return `@font-face{font-family:"${f.family}";font-weight:${f.weight};font-style:normal;src:url(data:font/woff2;base64,${btoa(bin)}) format("woff2");}`;
    }),
  )
    .then((rules) => rules.join(""))
    .catch((err) => {
      fontCssPromise = null; // allow a retry
      throw err;
    });
  return fontCssPromise;
}

function download(blob, filename) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

export async function buildSvg({ settings, composition }) {
  const css = await fontCss();
  return `<?xml version="1.0" encoding="UTF-8"?>\n${renderSvg(composition, settings, { fontCss: css, id: "export" })}`;
}

export async function exportSvg(current, filename) {
  download(new Blob([await buildSvg(current)], { type: "image/svg+xml" }), filename);
}

/** PNG at `scale` × the A4 point size (scale 3 → 1785 × 2526 px). */
export async function exportPng(current, filename, scale = 3) {
  const svg = await buildSvg(current);
  const img = new Image();
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  await img.decode();
  const canvas = document.createElement("canvas");
  canvas.width = POSTER.width * scale;
  canvas.height = POSTER.height * scale;
  canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("PNG encoding failed"))), "image/png"));
  download(blob, filename);
}
