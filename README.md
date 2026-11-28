# Swiss Grid Poster Engine

A browser tool that generates Swiss-style typographic posters on a strict grid. You type a title, subtitle and year, set the grid (columns, margin, gutter) and the type scale, and the engine composes an A4 poster in SVG. **Randomize** gives a new composition that still follows every grid rule. Posters export as SVG or PNG.

Built with Vite and vanilla JavaScript. There is no framework and no canvas drawing: the poster is a plain SVG string built from data.

**Live:** https://swiss-grid-poster-one.vercel.app

Slot #03 of my portfolio: https://leon-trueman.vercel.app

## Features

- **Text:** title, subtitle, year.
- **Grid:** 4–12 columns, margin 16–80 pt, gutter 0–32 pt, and a toggle for the grid overlay (columns, baseline lines, margin box).
- **Typography:** a modular type scale (minor third 1.2 up to the golden ratio 1.618), base size 8–14 pt, and left or right alignment (right alignment mirrors the whole composition).
- **Color presets:** Dark, Light and Accent, using the design tokens of my portfolio (`#0B0D10`, `#E6E9EE`, `#10B981`, …).
- **Randomize** picks a new seed. The same seed with the same settings always gives the same poster, so any result can be reproduced.
- **Export:**
  - SVG, with the fonts embedded.
  - PNG at 1785 × 2526 px (A4 at 3×).
- **Accessibility:**
  - Every control has a label.
  - Everything works with the keyboard, focus is clearly visible, and there is a skip link.
  - Export results are announced in a live region.
  - The SVG has a `<title>` and `<desc>`.
- **Responsive:** at 390 px the poster comes first and the controls sit below it. From 960 px they are side by side.

## How the grid algorithm works

The poster is A4 in points (595 × 842, ratio 1 : √2). Everything is placed on two grids.

### 1. Column grid (`src/grid.js`)

```
|margin| col |gutter| col |gutter| ... | col |margin|

column width = (595 − 2·margin − (columns − 1)·gutter) / columns
x(c)         = margin + c · (column width + gutter)      // left edge of column c
spanW(n)     = n · column width + (n − 1) · gutter       // block spanning n columns
```

Blocks never start or end between columns. Their width is always a whole number of columns.

### 2. Baseline grid

`baseline = base size × 1.5` (15 pt at a 10 pt base). Each block's top edge sits on a baseline line. The first baseline offset and the leading (line spacing) are whole half-baseline units, so every line of text lands on the (half) baseline grid. `npm test` checks this for 4,000 seed/setting combinations.

### 3. Type scale

`size(step) = base × ratio^step`. Labels use a fixed 8 pt mono, the subtitle uses step 1, the year step 2–4 and the title step 1–7.

### 4. Composition (`src/layout.js`)

A seeded random generator (`src/random.js`, mulberry32) makes every choice, so the result is deterministic. Each step:

1. **Header and footer:** mono labels with the real grid settings and the seed, set in two half-width spans.
2. **Subtitle:** spans ⅓ to ⅔ of the columns.
3. **Title:** spans 60–100% of the columns.
   - It starts at a random step between 5 and 7 and steps down the scale until every word fits the span and the title + subtitle stack fits 62% of the main area.
   - Words wrap greedily. Text width is measured with the real font (canvas `measureText`).
4. **Stack:** title and subtitle are anchored to the top or bottom of the main area and shifted by a whole number of baseline units. An accent rule sits one baseline above the title.
5. **Year:** either large, as a counterweight in the last column(s) on the opposite side, or small in the footer. The large year is only placed if it stays inside the margins and clears the text boxes.
6. **Accent block:** 1 to ⅓ of the columns wide and 3–12 baselines tall.
   - The engine makes up to 40 random tries to place it in free space (with a gutter / baseline gap from the text).
   - If nothing fits it is skipped. Empty space is part of the composition.

**Alignment:** `align: "right"` mirrors every column span (`start → columns − start − span`) and sets text with `text-anchor="end"`.

### 5. Rendering (`src/poster.js`)

The composition is a list of positioned elements (text blocks with line baselines, rectangles). The renderer turns it into an SVG string. Colors come from the active preset, and the grid overlay is optional.

### 6. Export (`src/export.js`)

- **SVG:** the four font files (latin subset) are fetched and inlined as base64 `@font-face` rules, so the SVG looks the same on any machine.
- **PNG:** the same SVG is drawn onto a canvas at 3× and saved. An SVG drawn as an image cannot load external fonts, which is why they are embedded.

## Project structure

```
index.html        UI markup (labeled form controls)
src/main.js       wiring: read settings → compose → render, randomize, export buttons
src/grid.js       column + baseline grid math (pure)
src/random.js     seeded PRNG (pure)
src/layout.js     composition engine (pure; text measuring is injected)
src/poster.js     SVG renderer (pure)
src/presets.js    color presets (portfolio tokens)
src/measure.js    canvas text measurement + font loading
src/export.js     SVG / PNG export with embedded fonts
src/styles.css    UI styles (dark, same tokens as the portfolio)
scripts/check-layout.mjs  property test for the engine (Node, no dependencies)
vercel.json       security header: only my portfolio may embed this page in an iframe
```

The engine (`grid`, `random`, `layout`, `poster`) has no DOM access, so it runs in Node: `npm test` composes 4,000 posters and checks that every baseline is on the grid, nothing leaves the margins, nothing overlaps, and the same seed gives the same result.

## Run locally

Requirements: Node.js 20 or newer.

```bash
npm install
npm run dev       # http://localhost:5173
npm run build     # production build in dist/
npm run preview   # serve dist/ locally
npm test          # layout property test (grid, margins, overlaps, determinism)
```

## Stack

- Vite (dev server and build)
- Vanilla JavaScript (ES modules)
- SVG
- Fonts: Space Grotesk and JetBrains Mono, self-hosted through `@fontsource` (SIL Open Font License)
- Hosting: Vercel

## Embedding

`vercel.json` sends `Content-Security-Policy: frame-ancestors 'self' https://leon-trueman.vercel.app http://localhost:3000`. Only this site, my portfolio, and the portfolio's local dev server can show the page in an iframe.

## License

MIT © 2026 Leon Trueman Tambunan. See [LICENSE](LICENSE).

## Author

Leon Trueman Tambunan · https://leon-trueman.vercel.app
