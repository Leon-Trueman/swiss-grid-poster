// Composition engine: turns the poster settings + a seed into a list of positioned elements.
// Pure: text widths come from the injected `measure(text, { size, family, weight })` function,
// so this file runs without a DOM.
import { makeGrid, place, overlaps, toUnits } from "./grid.js";
import { createRng } from "./random.js";

/** A4 in points (1 : √2). */
export const POSTER = { width: 595, height: 842 };

/** Classic modular type scales: size(step) = base × ratio^step. */
export const SCALES = [
  { id: "1.2", ratio: 1.2, label: "Minor third (1.2)" },
  { id: "1.25", ratio: 1.25, label: "Major third (1.25)" },
  { id: "1.333", ratio: 4 / 3, label: "Perfect fourth (1.333)" },
  { id: "1.5", ratio: 1.5, label: "Perfect fifth (1.5)" },
  { id: "1.618", ratio: 1.618, label: "Golden ratio (1.618)" },
];

const CAP = 0.72; // cap height of Space Grotesk ≈ 0.7 em: first baseline sits this far below the block top
const DESC = 0.22; // descender depth, for the block's bottom edge
const META_SIZE = 8; // mono labels (header/footer) stay small and fixed

function wrap(text, maxWidth, width, breakWords) {
  const words = text.trim().split(/\s+/).filter(Boolean);
  const lines = [];
  let cur = "";
  for (const word of words) {
    const candidate = cur ? `${cur} ${word}` : word;
    if (width(candidate) <= maxWidth) {
      cur = candidate;
      continue;
    }
    if (cur) lines.push(cur);
    cur = word;
    if (width(word) > maxWidth) {
      if (!breakWords) return null; // a single word is wider than the span → try a smaller size
      // Last resort: break the word by characters.
      let piece = "";
      for (const ch of word) {
        if (piece && width(piece + ch) > maxWidth) {
          lines.push(piece);
          piece = "";
        }
        piece += ch;
      }
      cur = piece;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

/** Wrap text into a column span; baselines are snapped to the baseline grid. */
function textBlock({ text, size, family, weight, tracking = 0, maxWidth, baseline, leading, measure, breakWords = false }) {
  const width = (s) => measure(s, { size, family, weight }) + tracking * size * Math.max(0, [...s].length - 1);
  const lines = wrap(text, maxWidth, width, breakWords);
  if (!lines || !lines.length) return null;
  // Leading and first-baseline offset are whole HALF-baseline units, so every line lands on the half-baseline grid.
  // The first baseline is rounded up; leading is rounded to the NEAREST half unit (never tighter than 0.88 em).
  const half = baseline / 2;
  let lineHeight = Math.max(1, Math.round((size * leading) / half)) * half;
  if (lineHeight < size * 0.88) lineHeight += half;
  const firstBaseline = toUnits(size * CAP, baseline / 2);
  return {
    lines,
    size,
    family,
    weight,
    tracking,
    lineHeight,
    firstBaseline,
    height: firstBaseline + (lines.length - 1) * lineHeight + size * DESC,
    widths: lines.map(width),
  };
}

/** Position a text block: top edge on a grid line, horizontal anchor from the alignment. */
function positionText(block, { x0, x1 }, top, align, fill, role) {
  const anchor = align === "right" ? "end" : "start";
  const w = Math.max(...block.widths);
  return {
    type: "text",
    role,
    fill,
    ...block,
    anchor,
    x: anchor === "end" ? x1 : x0,
    baselines: block.lines.map((_, i) => top + block.firstBaseline + i * block.lineHeight),
    box: { x0: anchor === "end" ? x1 - w : x0, x1: anchor === "end" ? x1 : x0 + w, y0: top, y1: top + block.height },
  };
}

export function compose(settings, measure) {
  const { title, subtitle, year, cols, margin, gutter, baseSize, scale, align, seed } = settings;
  const ratio = (SCALES.find((s) => s.id === scale) ?? SCALES[2]).ratio;
  const sizeAt = (step) => baseSize * ratio ** step;
  const baseline = Math.round(baseSize * 1.5 * 100) / 100;
  const g = makeGrid({ ...POSTER, cols, margin, gutter, baseline });
  const rng = createRng(seed);
  const elements = [];
  const metaFont = { size: META_SIZE, family: "mono", weight: 400, baseline, leading: 1, measure };

  // Header + footer: mono telemetry labels with the grid settings (left) and scale/seed (right).
  const half = Math.ceil(cols / 2);
  const metaLeft = `${cols} COL / GUTTER ${gutter} / MARGIN ${margin}`;
  const metaRight = `SCALE ${ratio.toFixed(3).replace(/0+$/, "")} / SEED ${String(seed).padStart(5, "0")}`;
  const headL = textBlock({ ...metaFont, text: metaLeft, maxWidth: g.spanW(half), breakWords: true });
  const headR = textBlock({ ...metaFont, text: metaRight, maxWidth: g.spanW(cols - half), breakWords: true });
  if (headL) elements.push(positionText(headL, place(g, 0, half, align), g.top, align, "muted", "meta"));
  if (headR) elements.push(positionText(headR, place(g, half, cols - half, align), g.top, align, "muted", "meta"));

  // Main area between header and footer (both on grid lines).
  const mainTop = g.y(4);
  const mainBottom = g.bottom - 3 * baseline;
  const mainH = mainBottom - mainTop;

  // 1. Subtitle: fixed size step 1, spans 1/3 – 2/3 of the columns.
  const minSub = Math.max(1, Math.ceil(cols / 3));
  const subSpan = rng.int(minSub, Math.max(minSub, Math.ceil((cols * 2) / 3)));
  const sub = subtitle.trim()
    ? textBlock({ text: subtitle, size: sizeAt(1), family: "display", weight: 400, maxWidth: g.spanW(subSpan), baseline, leading: 1.3, measure, breakWords: true })
    : null;
  const gap = 2 * baseline;
  const subReserve = sub ? sub.height + gap : 0;

  // 2. Title: spans 60–100% of the columns, starts at a random step 5–7 and steps DOWN the scale
  //    until every word fits the span and the title + subtitle stack fits 62% of the main area.
  const titleSpan = rng.int(Math.ceil(cols * 0.6), cols);
  const titleStart = rng.chance(0.6) ? 0 : rng.int(0, cols - titleSpan);
  const startStep = rng.int(5, 7);
  let tb = null;
  if (title.trim()) {
    for (let step = startStep; step >= 1 && !tb; step--) {
      const candidate = textBlock({
        text: title,
        size: sizeAt(step),
        family: "display",
        weight: 700,
        tracking: -0.02,
        maxWidth: g.spanW(titleSpan),
        baseline,
        leading: 0.95,
        measure,
        breakWords: step === 1,
      });
      if (candidate && (candidate.height + subReserve <= mainH * 0.62 || step === 1)) tb = candidate;
    }
  }

  // 3. Vertical stack: title + subtitle anchored to the top or bottom of the main area,
  //    shifted by a random whole number of baseline units.
  const stackH = (tb ? tb.height : 0) + (tb && sub ? gap : 0) + (sub ? sub.height : 0);
  const slackRows = Math.max(0, Math.floor((mainH - stackH) / baseline));
  const anchorTop = rng.chance(0.5);
  const offset = rng.int(0, Math.min(slackRows, 6)) * baseline;
  const stackTop = anchorTop ? mainTop + offset : g.snapDown(mainBottom - stackH - offset);
  const subFirst = rng.chance(0.3); // subtitle above the title sometimes
  const subStart = rng.chance(0.5) ? Math.min(titleStart, cols - subSpan) : rng.int(0, cols - subSpan);
  const taken = [];
  let cursor = Math.max(mainTop, stackTop);
  const order = subFirst ? ["sub", "title"] : ["title", "sub"];
  for (const part of order) {
    if (part === "title" && tb) {
      const el = positionText(tb, place(g, titleStart, titleSpan, align), cursor, align, "fg", "title");
      elements.push(el);
      taken.push(el.box);
      // Accent rule one baseline above the title, across the title span.
      const span = place(g, titleStart, titleSpan, align);
      elements.push({ type: "rect", role: "rule", fill: "accent", x: span.x0, y: cursor - baseline, w: span.x1 - span.x0, h: 3 });
      cursor = g.snapUp(cursor + tb.height + gap);
    }
    if (part === "sub" && sub) {
      const el = positionText(sub, place(g, subStart, subSpan, align), cursor, align, "fg", "subtitle");
      elements.push(el);
      taken.push(el.box);
      cursor = g.snapUp(cursor + sub.height + gap);
    }
  }

  // 4. Year: large mono counterweight on the opposite side of the stack, or small in the footer.
  const yearText = year.trim();
  let yearPlaced = false;
  if (yearText && rng.chance(0.55)) {
    const yearSpan = Math.max(1, Math.ceil(cols / 4));
    for (let step = 4; step >= 2 && !yearPlaced; step--) {
      const yb = textBlock({ text: yearText, size: sizeAt(step), family: "mono", weight: 500, maxWidth: g.spanW(cols), baseline, leading: 1, measure });
      if (!yb) continue;
      const top = anchorTop ? g.snapDown(mainBottom - yb.height) : mainTop;
      const el = positionText(yb, place(g, cols - yearSpan, yearSpan, align), top, align, "fg", "year");
      // The large year hangs from the last column(s); it must stay inside the margins and clear the text.
      const inside = el.box.x0 >= g.left - 0.5 && el.box.x1 <= g.right + 0.5;
      if (inside && !taken.some((b) => overlaps(b, el.box))) {
        elements.push(el);
        taken.push(el.box);
        yearPlaced = true;
      }
    }
  }
  // Footer labels: their (single) baseline sits on the last grid line.
  const footer = textBlock({ ...metaFont, text: `BASELINE ${baseline}PT`, maxWidth: g.spanW(half), breakWords: true });
  if (footer) elements.push(positionText(footer, place(g, 0, half, align), g.bottom - footer.firstBaseline, align, "muted", "meta"));
  if (yearText && !yearPlaced) {
    const yb = textBlock({ ...metaFont, text: yearText, maxWidth: g.spanW(cols - half), breakWords: true });
    if (yb) elements.push(positionText(yb, place(g, half, cols - half, align), g.bottom - yb.firstBaseline, align, "fg", "year"));
  }

  // 5. Accent block: 1 to cols/3 columns wide, 3–12 baselines tall, dropped into free space
  //    (up to 40 random tries; skipped if nothing fits — empty space is part of the grid, too).
  if (rng.chance(0.8)) {
    const maxSpan = Math.max(1, Math.floor(cols / 3));
    for (let i = 0; i < 40; i++) {
      const span = rng.int(1, maxSpan);
      const rowsTall = rng.int(3, 12);
      const startCol = rng.int(0, cols - span);
      const topRow = rng.int(4, Math.max(4, g.rows - 3 - rowsTall));
      const { x0, x1 } = place(g, startCol, span, align);
      const box = { x0, x1, y0: g.y(topRow), y1: g.y(topRow + rowsTall) };
      const pad = { x0: box.x0 - gutter, x1: box.x1 + gutter, y0: box.y0 - baseline * 2, y1: box.y1 + baseline };
      if (box.y1 > mainBottom || taken.some((b) => overlaps(b, pad))) continue;
      elements.push({ type: "rect", role: "block", fill: "accent", x: box.x0, y: box.y0, w: box.x1 - box.x0, h: box.y1 - box.y0 });
      break;
    }
  }

  return { grid: g, ratio, baseline, elements };
}
