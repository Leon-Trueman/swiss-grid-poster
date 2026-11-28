// Property test for the composition engine (no DOM, no dependencies): node scripts/check-layout.mjs
// For many seeds × settings it checks that
//   1. every text baseline lies on the half-baseline grid,
//   2. nothing leaves the margins (descenders may hang below the last baseline),
//   3. title, subtitle, year, labels and the accent block never overlap,
//   4. the same seed + settings gives exactly the same composition.
import { compose } from "../src/layout.js";
import { overlaps } from "../src/grid.js";

// Approximate glyph widths (the browser uses the real font via canvas measureText).
const measure = (text, { size, family }) => [...text].length * size * (family === "mono" ? 0.6 : 0.55);
const SCALES = ["1.2", "1.25", "1.333", "1.5", "1.618"];
const TITLES = ["Form Follows Grid", "Supercalifragilisticexpialidocious typography", "A", ""];
const RUNS = 4000;
const problems = [];

for (let seed = 1; seed <= RUNS; seed++) {
  const settings = {
    title: TITLES[seed % TITLES.length],
    subtitle: seed % 5 ? "A typographic poster built on a strict column and baseline grid" : "",
    year: seed % 3 ? "2026" : "",
    cols: 4 + (seed % 9),
    margin: 16 + (seed % 17) * 4,
    gutter: (seed % 17) * 2,
    baseSize: 8 + (seed % 7),
    scale: SCALES[seed % SCALES.length],
    align: seed % 2 ? "left" : "right",
    seed,
  };
  const r = compose(settings, measure);
  const g = r.grid;
  const half = r.baseline / 2;
  const boxes = [];
  for (const e of r.elements) {
    const box = e.box ?? { x0: e.x, x1: e.x + e.w, y0: e.y, y1: e.y + e.h };
    const lastY = e.type === "text" ? e.baselines.at(-1) : box.y1;
    if (box.x0 < g.left - 0.5 || box.x1 > g.right + 0.5 || lastY > g.height - g.margin + 0.5 || (e.role !== "rule" && box.y0 < g.top - 0.5))
      problems.push(`seed ${seed}: ${e.role} leaves the margins`);
    if (e.type === "text")
      for (const y of e.baselines) {
        const units = (y - g.margin) / half;
        if (Math.abs(units - Math.round(units)) > 1e-6) problems.push(`seed ${seed}: ${e.role} baseline ${y} is off the grid`);
      }
    if (e.role !== "rule") boxes.push({ role: e.role, box });
  }
  for (let i = 0; i < boxes.length; i++)
    for (let j = i + 1; j < boxes.length; j++)
      if (overlaps(boxes[i].box, boxes[j].box)) problems.push(`seed ${seed}: ${boxes[i].role} overlaps ${boxes[j].role}`);
  if (JSON.stringify(compose(settings, measure).elements) !== JSON.stringify(r.elements)) problems.push(`seed ${seed}: not deterministic`);
}

if (problems.length) {
  console.error(`✗ ${problems.length} problem(s):\n  ${problems.slice(0, 20).join("\n  ")}`);
  process.exit(1);
}
console.log(`✓ layout check passed: ${RUNS} compositions on the grid, inside the margins, no overlaps, deterministic.`);
