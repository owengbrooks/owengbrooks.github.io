import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as fontkit from 'fontkit';
import sharp from 'sharp';

const W = 1200;
const H = 630;
const MARGIN = 72;

// Light theme values from src/styles/global.css (scripts can't read CSS variables).
const C = {
  paper: '#fcfdfc',
  ink: '#17211d',
  ink2: '#53615a',
  rule: '#d8dfdb',
  raised: '#d23f3a',
  cut: '#2a78d6',
  same: '#a3a9a6',
};

const NAME = 'Owen Brooks';
const AFFILIATION = 'Economics · University of Oregon';

const besleyPath = fileURLToPath(
  import.meta.resolve('@fontsource-variable/besley/files/besley-latin-wght-normal.woff2'),
);
const publicSansPath = fileURLToPath(
  import.meta.resolve('@fontsource-variable/public-sans/files/public-sans-latin-wght-normal.woff2'),
);

const besley = fontkit.openSync(besleyPath).getVariation({ wght: 500 });
const publicSans = fontkit.openSync(publicSansPath).getVariation({ wght: 500 });

function textPaths(font, text, size, x, baselineY, fill) {
  const run = font.layout(text);
  const scale = size / font.unitsPerEm;
  let penX = 0;
  const glyphs = [];

  for (let i = 0; i < run.glyphs.length; i++) {
    const glyph = run.glyphs[i];
    const pos = run.positions[i];
    const d = glyph.path.toSVG();
    if (d) {
      const gx = penX + pos.xOffset;
      const gy = pos.yOffset;
      glyphs.push(`<path transform="translate(${gx.toFixed(1)},${gy.toFixed(1)})" d="${d}"/>`);
    }
    penX += pos.xAdvance;
  }

  return {
    width: penX * scale,
    capHeight: (font.capHeight / font.unitsPerEm) * size,
    svg: `<g fill="${fill}" transform="translate(${x.toFixed(1)},${baselineY.toFixed(1)}) scale(${scale.toFixed(6)},${(-scale).toFixed(6)})">${glyphs.join('')}</g>`,
  };
}

// Compute text sizing and vertical centering.
const nameSize = 72;
const subSize = 24;
const lineGap = 24;

const nameRun = besley.layout(NAME);
const nameScale = nameSize / besley.unitsPerEm;
const nameWidth = nameRun.advanceWidth * nameScale;
const nameCap = (besley.capHeight / besley.unitsPerEm) * nameSize;

const subCap = (publicSans.capHeight / publicSans.unitsPerEm) * subSize;
const blockHeight = nameCap + lineGap + subCap;
const nameBaseline = H / 2 - blockHeight / 2 + nameCap;
const subBaseline = nameBaseline + lineGap + subCap;

const nameSvg = textPaths(besley, NAME, nameSize, MARGIN, nameBaseline, C.ink);
const subSvg = textPaths(publicSans, AFFILIATION, subSize, MARGIN, subBaseline, C.ink2);

// Scatter plot geometry (unlabelled tariff schedule).
const PLOT_SIZE = 480;
const PLOT_X = W - MARGIN - PLOT_SIZE;
const PLOT_Y = (H - PLOT_SIZE) / 2;
const MAX_R = 24;
const MIN_R = 2;

const sx = (v) => PLOT_X + (v / 100) * PLOT_SIZE;
const sy = (v) => PLOT_Y + PLOT_SIZE - (v / 100) * PLOT_SIZE;

const raw = JSON.parse(readFileSync(new URL('../src/data/schedule.json', import.meta.url), 'utf8'));
const rows = raw.filter((d) => d.a >= 0 && d.a <= 100 && d.b >= 0 && d.b <= 100);
const maxW = Math.max(...rows.map((d) => d.w));

const ticks = [0, 25, 50, 75, 100];
const gridLines = ticks
  .flatMap((t) => [
    `<line x1="${sx(t).toFixed(1)}" y1="${PLOT_Y}" x2="${sx(t).toFixed(1)}" y2="${PLOT_Y + PLOT_SIZE}" stroke="${C.rule}" stroke-width="1"/>`,
    `<line x1="${PLOT_X}" y1="${sy(t).toFixed(1)}" x2="${PLOT_X + PLOT_SIZE}" y2="${sy(t).toFixed(1)}" stroke="${C.rule}" stroke-width="1"/>`,
  ])
  .join('');

const diagonal = `<line x1="${sx(0)}" y1="${sy(0)}" x2="${sx(100)}" y2="${sy(100)}" stroke="${C.ink2}" stroke-opacity="0.45" stroke-width="1.25" stroke-dasharray="5 5"/>`;

// Draw grey first, then coloured (largest first so smaller points stay visible on top).
const same = rows.filter((d) => d.b === d.a).sort((p, q) => q.w - p.w);
const changed = rows.filter((d) => d.b !== d.a).sort((p, q) => q.w - p.w);

const circle = (d, color, opacity) => {
  const r = Math.max(MIN_R, Math.sqrt(d.w / maxW) * MAX_R);
  return `<circle cx="${sx(d.a).toFixed(1)}" cy="${sy(d.b).toFixed(1)}" r="${r.toFixed(2)}" fill="${color}" fill-opacity="${opacity}" stroke="${C.paper}" stroke-width="1"/>`;
};

const circles = [
  ...same.map((d) => circle(d, C.same, 0.5)),
  ...changed.map((d) => circle(d, d.b > d.a ? C.raised : C.cut, 0.75)),
].join('');

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <rect width="${W}" height="${H}" fill="${C.paper}"/>
  ${gridLines}
  ${diagonal}
  ${circles}
  ${nameSvg.svg}
  ${subSvg.svg}
</svg>`;

const outPath = new URL('../public/og.png', import.meta.url);
const png = await sharp(Buffer.from(svg)).png({ compressionLevel: 9 }).toBuffer();
writeFileSync(outPath, png);

console.log(
  `og.png written (${png.length} bytes). Name width: ${nameWidth.toFixed(1)}px (right edge: ${(MARGIN + nameWidth).toFixed(1)}px), sub width: ${subSvg.width.toFixed(1)}px, plot left: ${PLOT_X}px (largest dot left edge: ${(PLOT_X - MAX_R).toFixed(1)}px).`,
);
