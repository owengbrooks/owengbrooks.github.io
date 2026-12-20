// Builds the site into a private folder and checks one area of it.
// Usage: node checks/check.mjs <schedule|aggregate|home|research|cv|text|social|all>
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs';
import { join } from 'node:path';

const area = process.argv[2] ?? 'all';
mkdirSync('.astro', { recursive: true });
const out = mkdtempSync(join('.astro', 'check-'));
const errors = [];
const ok = (cond, message) => { if (!cond) errors.push(message); };
const run = (script, args) => {
  const r = spawnSync('npx', [script, ...args], { encoding: 'utf8', shell: true });
  if (r.status !== 0) { console.error((r.stdout + r.stderr).slice(-6000)); console.error(`FAILED: ${script}`); process.exit(1); }
};
run('astro', ['build', '--outDir', out.replaceAll('\\', '/')]);
run('astro', ['check']);

const read = (f) => (existsSync(join(out, f)) ? readFileSync(join(out, f), 'utf8') : (errors.push(`missing ${f}`), ''));
const decode = (s) => s.replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
  .replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&');
const squash = (s) => s.replace(/\s+/g, '');
const main = (html) => html.match(/<main[^>]*>([\s\S]*)<\/main>/)?.[1] ?? '';
const textOf = (html) => squash(decode(main(html).replace(/<(script|style)[\s\S]*?<\/\1>/g, '').replace(/<[^>]+>/g, ' ')));
const plain = (md) => md.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/[*]/g, '');

// Every line of the old page must appear, word for word, in the new one.
function keepsText(page, golden, skip = []) {
  const text = textOf(read(page));
  const md = readFileSync(`checks/golden/${golden}`, 'utf8').replace(/\r\n/g, '\n');
  const body = md.slice(md.indexOf('Canonical URL')).split('\n').slice(1);
  for (const raw of body) {
    for (const part of plain(raw.replace(/^(#+|-) /, '')).split(' · ')) {
      const want = squash(part);
      if (want && !skip.some((s) => part.includes(s)) && !text.includes(want)) errors.push(`${page}: text missing: "${part.trim().slice(0, 90)}"`);
    }
  }
}
function page(name) {
  const html = read(name);
  ok((html.match(/<h1[\s>]/g) ?? []).length === 1, `${name}: needs exactly one h1`);
  const levels = [...html.matchAll(/<h([1-6])[\s>]/g)].map((m) => +m[1]);
  levels.forEach((l, i) => ok(i === 0 || l <= levels[i - 1] + 1, `${name}: heading jumps from h${levels[i - 1]} to h${l}`));
  for (const [, href] of html.matchAll(/(?:href|src)="(\/[^"#]*)"/g)) {
    const f = href === '/' ? 'index.html' : href.slice(1).split('?')[0];
    ok(existsSync(join(out, f)), `${name}: broken link ${href}`);
  }
  const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
  ok(new Set(ids).size === ids.length, `${name}: duplicate ids`);
  ok(!/style="[^"]*#[0-9a-f]{3,6}/i.test(html), `${name}: hard-coded colour in a style attribute`);
  return html;
}
const figure = (html, name) => html.match(new RegExp(`<figure[^>]*data-figure="${name}"[\\s\\S]*?</figure>`))?.[0] ?? (errors.push(`no ${name} figure`), '');

const checks = {
  schedule() {
    for (const [f, variant] of [['index.html', 'compact'], ['research.html', 'full']]) {
      const fig = figure(page(f), 'schedule');
      ok(fig.includes(`data-variant="${variant}"`), `${f}: schedule variant`);
      ok((fig.match(/data-line/g) ?? []).length === 246, `${f}: expected 246 [data-line] circles in the server-rendered HTML`);
      for (const n of ['Cane sugar', 'Beet sugar', 'Dress goods', 'Tin plate']) ok(fig.includes(n), `${f}: label ${n}`);
      for (const n of ['58', '52', '136']) ok(decode(fig.replace(/<[^>]+>/g, ' ')).includes(n), `${f}: count ${n}`);
      ok(/role="img"|aria-label/.test(fig), `${f}: figure needs an accessible name`);
      ok(fig.includes('figcaption'), `${f}: figcaption`);
    }
    ok(/<table/.test(figure(read('research.html'), 'schedule')), 'full variant needs a table view');
  },
  aggregate() {
    const fig = figure(page('research.html'), 'aggregate');
    ok((fig.match(/data-series/g) ?? []).length >= 2, 'two [data-series] lines');
    for (const n of ['45%', '49%', '30%', '22%', 'On dutiable imports', 'On all imports', 'McKinley Tariff']) ok(decode(fig.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').includes(n), `aggregate label ${n}`);
    ok(/<table/.test(fig), 'aggregate needs a table view');
    ok((fig.match(/<tr/g) ?? []).length >= 49, 'table has all 48 years');
  },
  home() {
    const html = page('index.html');
    keepsText('index.html', 'index.md');
    const ld = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)?.[1] ?? '{}');
    ok(ld['@type'] === 'Person' && ld['@id'] === 'https://owengbrooks.github.io/#person' && ld.sameAs?.length === 2, 'homepage Person JSON-LD');
  },
  research() {
    const html = page('research.html');
    keepsText('research.html', 'research.md');
    ok(/id="mckinley-tariff"/.test(html), '#mckinley-tariff anchor must survive');
    const ld = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)?.[1] ?? '{}');
    ok(ld['@type'] === 'ScholarlyArticle', 'research ScholarlyArticle JSON-LD');
  },
  cv() {
    const html = page('cv.html');
    keepsText('cv.html', 'cv.md', ['Publications: Working Papers']);
    ok(/href="\/owenbrooks_CV\.pdf"/.test(html) && /href="\/owenbrooks_resume\.pdf"/.test(html), 'both PDFs linked');
    ok(!/541-668-0921|gmail/.test(html), 'private contact details must not be on the page');
  },
  text() {
    const same = (s) => s.replace(/\r\n/g, '\n').replace(/[ \t]+$/gm, '').replace(/\n{2,}/g, '\n').trim();
    for (const f of ['index.md', 'cv.md', 'research.md']) {
      const a = same(read(f)).split('\n'), b = same(readFileSync(`checks/golden/${f}`, 'utf8')).split('\n');
      b.forEach((line, i) => ok(a[i] === line, `${f} line ${i + 1}: expected "${line.slice(0, 80)}" got "${(a[i] ?? '').slice(0, 80)}"`));
      ok(a.length === b.length, `${f}: ${a.length} lines, expected ${b.length}`);
    }
    const llms = read('llms.txt'), map = read('sitemap.xml');
    for (const s of ['# Owen Brooks', 'https://owengbrooks.github.io/index.md', 'https://owengbrooks.github.io/research.md', 'https://owengbrooks.github.io/cv.md']) ok(llms.includes(s), `llms.txt: ${s}`);
    ok((map.match(/<loc>/g) ?? []).length === 3 && map.includes('<loc>https://owengbrooks.github.io/research.html</loc>'), 'sitemap lists the 3 pages');
  },
  social() {
    const png = join(out, 'og.png');
    ok(existsSync(png), 'og.png missing');
    if (existsSync(png)) {
      const b = readFileSync(png);
      ok(b.readUInt32BE(16) === 1200 && b.readUInt32BE(20) === 630, 'og.png must be 1200x630');
      ok(statSync(png).size < 300_000, 'og.png must be under 300 KB');
    }
    ok(/<svg/.test(read('favicon.svg')), 'favicon.svg');
    ok(read('404.html').includes('noindex'), '404 must be noindex');
    ok((read('404.html').match(/<h1[\s>]/g) ?? []).length === 1, '404: one h1');
  },
};
const todo = area === 'all' ? Object.keys(checks) : [area];
for (const c of todo) checks[c]();
rmSync(out, { recursive: true, force: true });
if (errors.length) { console.error([...new Set(errors)].map((e) => `✗ ${e}`).join('\n')); process.exit(1); }
console.log(`✓ ${todo.join(', ')}`);
