// Renders a composition (from layout.js) to an SVG string. Pure: no DOM.
import { POSTER } from "./layout.js";
import { PRESETS } from "./presets.js";

export const FONT_STACK = {
  display: "'Space Grotesk', system-ui, sans-serif",
  mono: "'JetBrains Mono', ui-monospace, monospace",
};

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const n = (v) => Math.round(v * 100) / 100;

function gridOverlay(g, color) {
  const cols = Array.from({ length: g.cols }, (_, c) => `<rect x="${n(g.x(c))}" y="${n(g.top)}" width="${n(g.colW)}" height="${n(g.bottom - g.top)}"/>`).join("");
  const lines = Array.from({ length: g.rows + 1 }, (_, r) => `<line x1="${n(g.left)}" x2="${n(g.right)}" y1="${n(g.y(r))}" y2="${n(g.y(r))}"/>`).join("");
  return `<g aria-hidden="true">
<g fill="${color}" fill-opacity="0.07">${cols}</g>
<g stroke="${color}" stroke-opacity="0.16" stroke-width="0.5">${lines}</g>
<rect x="${n(g.left)}" y="${n(g.top)}" width="${n(g.right - g.left)}" height="${n(g.bottom - g.top)}" fill="none" stroke="${color}" stroke-opacity="0.45" stroke-width="0.75"/>
</g>`;
}

function element(el, colors) {
  if (el.type === "rect") return `<rect x="${n(el.x)}" y="${n(el.y)}" width="${n(el.w)}" height="${n(el.h)}" fill="${colors[el.fill]}"/>`;
  const attrs = [
    `font-family="${FONT_STACK[el.family]}"`,
    `font-size="${n(el.size)}"`,
    `font-weight="${el.weight}"`,
    `fill="${colors[el.fill]}"`,
    `text-anchor="${el.anchor}"`,
    el.tracking ? `letter-spacing="${n(el.tracking * el.size)}"` : "",
  ].filter(Boolean);
  const lines = el.lines.map((line, i) => `<tspan x="${n(el.x)}" y="${n(el.baselines[i])}">${esc(line)}</tspan>`).join("");
  return `<text ${attrs.join(" ")}>${lines}</text>`;
}

/**
 * @param composition result of compose()
 * @param settings     poster settings (preset, showGrid, texts for <title>/<desc>)
 * @param fontCss      optional @font-face CSS to embed (used by export so the file renders anywhere)
 */
export function renderSvg(composition, settings, { fontCss = "", id = "poster" } = {}) {
  const colors = PRESETS[settings.preset] ?? PRESETS.dark;
  const { grid: g } = composition;
  const label = settings.title.trim() || "Untitled poster";
  const desc = `Swiss grid poster, ${g.cols} columns, gutter ${g.gutter}, margin ${g.margin}, baseline ${composition.baseline}pt, ${colors.label.toLowerCase()} preset, seed ${settings.seed}.${
    settings.subtitle.trim() ? ` Subtitle: ${settings.subtitle.trim()}.` : ""
  }${settings.year.trim() ? ` Year: ${settings.year.trim()}.` : ""}`;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${POSTER.width} ${POSTER.height}" width="${POSTER.width}" height="${POSTER.height}" role="img" aria-labelledby="${id}-title ${id}-desc">
<title id="${id}-title">${esc(label)}</title>
<desc id="${id}-desc">${esc(desc)}</desc>
${fontCss ? `<defs><style>${fontCss}</style></defs>` : ""}
<rect width="100%" height="100%" fill="${colors.bg}"/>
${settings.showGrid ? gridOverlay(g, colors.grid) : ""}
${composition.elements.map((el) => element(el, colors)).join("\n")}
</svg>`;
}
