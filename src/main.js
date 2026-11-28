import "@fontsource/space-grotesk/400.css";
import "@fontsource/space-grotesk/700.css";
import "@fontsource/jetbrains-mono/400.css";
import "@fontsource/jetbrains-mono/500.css";
import "./styles.css";
import { compose, SCALES } from "./layout.js";
import { renderSvg } from "./poster.js";
import { PRESETS } from "./presets.js";
import { measure, loadFonts } from "./measure.js";
import { MAX_SEED, randomSeed } from "./random.js";
import { exportSvg, exportPng } from "./export.js";

const form = document.getElementById("controls");
const posterEl = document.getElementById("poster");
const metaEl = document.getElementById("poster-meta");
const statusEl = document.getElementById("status");

// Fill the selects/radios that come from data.
const scaleSelect = document.getElementById("scale");
for (const s of SCALES) scaleSelect.add(new Option(s.label, s.id, s.id === "1.333", s.id === "1.333"));
document.getElementById("presets").innerHTML = Object.entries(PRESETS)
  .map(
    ([id, p], i) =>
      `<label><input type="radio" name="preset" value="${id}"${i === 0 ? " checked" : ""} /><span><i class="swatch" style="background:${p.bg}" aria-hidden="true"></i>${p.label}</span></label>`,
  )
  .join("");

const clampInt = (v, min, max, fallback) => {
  const x = Math.round(Number(v));
  return Number.isFinite(x) ? Math.min(max, Math.max(min, x)) : fallback;
};

function readSettings() {
  const f = form.elements;
  return {
    title: f.title.value,
    subtitle: f.subtitle.value,
    year: f.year.value,
    cols: Number(f.cols.value),
    margin: Number(f.margin.value),
    gutter: Number(f.gutter.value),
    baseSize: Number(f.baseSize.value),
    scale: f.scale.value,
    align: f.align.value,
    showGrid: f.showGrid.checked,
    preset: f.preset.value,
    seed: clampInt(f.seed.value, 1, MAX_SEED, 1),
  };
}

let current = null;
function render() {
  const settings = readSettings();
  const f = form.elements;
  f.colsOut.value = settings.cols;
  f.marginOut.value = settings.margin;
  f.gutterOut.value = settings.gutter;
  f.baseSizeOut.value = settings.baseSize;
  const composition = compose(settings, measure);
  posterEl.innerHTML = renderSvg(composition, settings);
  metaEl.textContent = `${settings.cols} col · gutter ${settings.gutter} · margin ${settings.margin} · baseline ${composition.baseline} pt · seed ${settings.seed}`;
  current = { settings, composition };
}

form.addEventListener("input", render);
form.addEventListener("submit", (e) => e.preventDefault());
form.elements.seed.addEventListener("change", (e) => {
  e.target.value = clampInt(e.target.value, 1, MAX_SEED, 1);
  render();
});
document.getElementById("randomize").addEventListener("click", () => {
  form.elements.seed.value = randomSeed();
  render();
  statusEl.textContent = `New composition, seed ${current.settings.seed}.`;
});

// Export buttons: disabled while working, result announced to screen readers.
async function runExport(button, kind) {
  const { settings } = current;
  const filename = `swiss-grid-poster-${settings.seed}.${kind}`;
  button.disabled = true;
  statusEl.textContent = `Exporting ${kind.toUpperCase()}…`;
  try {
    await (kind === "svg" ? exportSvg : exportPng)(current, filename);
    statusEl.textContent = `Exported ${filename}.`;
  } catch {
    statusEl.textContent = `Export failed. Please try again.`;
  } finally {
    button.disabled = false;
  }
}
const svgBtn = document.getElementById("export-svg");
const pngBtn = document.getElementById("export-png");
svgBtn.addEventListener("click", () => runExport(svgBtn, "svg"));
pngBtn.addEventListener("click", () => runExport(pngBtn, "png"));

await loadFonts();
render();
