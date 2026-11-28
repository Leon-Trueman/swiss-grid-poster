// Column grid + baseline grid. Pure math, no DOM.
//
//   |margin| col | gutter | col | gutter | ... | col |margin|
//
// Column width = (inner width − gutters) / columns. Vertical positions use a baseline grid:
// every line of text sits on a multiple of `baseline`, counted from the top margin.

export function makeGrid({ width, height, cols, margin, gutter, baseline }) {
  const innerW = width - 2 * margin;
  const colW = (innerW - (cols - 1) * gutter) / cols;
  if (colW <= 0) throw new RangeError("Grid has no room for columns: lower the margin or gutter.");
  const rows = Math.floor((height - 2 * margin) / baseline);

  return {
    width,
    height,
    cols,
    margin,
    gutter,
    baseline,
    colW,
    rows,
    top: margin,
    bottom: margin + rows * baseline,
    left: margin,
    right: width - margin,
    /** Left edge of column `c` (0-based). */
    x: (c) => margin + c * (colW + gutter),
    /** Width of a block that spans `n` columns (gutters between them included). */
    spanW: (n) => n * colW + (n - 1) * gutter,
    /** y of baseline-grid line `r` (0 = top margin). */
    y: (r) => margin + r * baseline,
    /** Snap a y value down/up onto the baseline grid. */
    snapDown: (v) => margin + Math.floor((v - margin) / baseline + 1e-6) * baseline,
    snapUp: (v) => margin + Math.ceil((v - margin) / baseline - 1e-6) * baseline,
  };
}

/** Round a length up to a whole number of baseline units (used for leading). */
export const toUnits = (v, unit) => Math.max(1, Math.ceil(v / unit - 1e-6)) * unit;

/**
 * Horizontal placement of a column span. With `align: "right"` the composition is mirrored:
 * a span that starts at column `start` from the left starts at the same column from the right.
 */
export function place(grid, start, span, align) {
  const s = align === "right" ? grid.cols - start - span : start;
  const x0 = grid.x(s);
  return { x0, x1: x0 + grid.spanW(span) };
}

export const overlaps = (a, b) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;
