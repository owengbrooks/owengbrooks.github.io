// Generates the plain-text versions of the site from the HTML pages:
//   index.md, research.md, cv.md, misc.md, llms.txt, sitemap.xml
// The HTML is the only source. Run `node build.mjs` after editing a page and
// commit the results: GitHub Pages serves this folder as is, with no build.
import { readFileSync, writeFileSync } from 'node:fs';

const SITE = 'https://owengbrooks.github.io';
const PAGES = ['index', 'research', 'cv', 'misc'];

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', nbsp: ' ', middot: '·', eacute: 'é', ndash: '–', mdash: '—' };
const decode = (s) => s.replace(/&(\w+);/g, (match, name) => {
  if (!(name in ENTITIES)) throw new Error(`Unknown entity ${match}: add it to ENTITIES`);
  return ENTITIES[name];
});

const BLOCKS = { h2: '## ', h3: '### ', li: '- ', p: '', ul: '', div: '', section: '', article: '' };
const IGNORED = ['span', 'embed'];

// Links between pages point to the Markdown versions; all links are absolute.
function absolute(href) {
  const url = new URL(href, `${SITE}/`);
  if (url.origin === SITE) url.pathname = url.pathname.replace(/\.html$/, '.md');
  return url.href;
}

// Handles only the tags this site uses, and stops on any other tag so that
// content is never dropped silently.
function toMarkdown(html) {
  const blocks = [];
  let text = '', prefix = '', href = '';
  const flush = () => {
    const body = text.replace(/[ \n]+/g, ' ').replace(/ ?\r ?/g, '  \n').trim();
    if (body) blocks.push(prefix + body);
    text = '';
  };
  for (const [token, close, tag, attrs] of html.matchAll(/<!--[\s\S]*?-->|<(\/?)(\w+)([^>]*)>|[^<]+/g)) {
    if (token.startsWith('<!--')) continue;
    if (!tag) text += decode(token);
    else if (tag in BLOCKS) { flush(); prefix = close ? '' : BLOCKS[tag]; }
    else if (tag === 'br') text += '\r';
    else if (tag === 'em') text += '*';
    else if (tag === 'strong') text += '**';
    else if (tag === 'a') {
      if (!close) href = absolute(decode(attrs.match(/href="([^"]*)"/)[1]));
      text += close ? `](${href})` : '[';
    } else if (!IGNORED.includes(tag)) throw new Error(`Unhandled tag <${tag}>: add it to build.mjs`);
  }
  flush();
  return blocks.reduce((md, block) =>
    md + (md.split('\n').at(-1).startsWith('- ') && block.startsWith('- ') ? '\n' : '\n\n') + block);
}

function find(html, pattern, what) {
  const match = html.match(pattern);
  if (!match) throw new Error(`Missing ${what}`);
  return match[1];
}

const pages = PAGES.map((name) => {
  const html = readFileSync(`${name}.html`, 'utf8').replace(/\r\n/g, '\n');
  return {
    name,
    html,
    title: decode(find(html, /<title>(.*?)<\/title>/, `title in ${name}.html`)),
    description: decode(find(html, /<meta name="description" content="(.*?)">/, `description in ${name}.html`)),
    url: find(html, /<link rel="canonical" href="(.*?)">/, `canonical URL in ${name}.html`),
    markdown: toMarkdown(find(html, /<main[^>]*>([\s\S]*)<\/main>/, `<main> in ${name}.html`)),
  };
});

for (const p of pages) {
  writeFileSync(`${p.name}.md`, `# ${p.title}\n\n> ${p.description}\n\nCanonical URL: <${p.url}>\n\n${p.markdown}\n`);
}

// The llms.txt summary is the Person description in the homepage's JSON-LD.
const [index, research, cv] = pages;
const person = JSON.parse(find(index.html, /<script type="application\/ld\+json">([\s\S]*?)<\/script>/, 'JSON-LD in index.html'));
const section = (heading, p) => `## ${heading}\n\n- [${heading}](${SITE}/${p.name}.md): ${p.description}\n`;
writeFileSync('llms.txt', [
  `# ${person.name}\n`,
  `> ${person.description}\n`,
  section('About', index),
  section('Research', research),
  section('CV', cv),
].join('\n'));

writeFileSync('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${pages.map((p) => `  <url><loc>${p.url}</loc></url>`).join('\n')}
</urlset>
`);
