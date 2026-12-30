import { cv, cvDownloads, presentations } from '../data/cv';
import { home, pages, personDescription, research, site, tax } from '../data/site';

interface PageMeta {
  title: string;
  description: string;
  path: string;
}

const markdownPaths = new Map(Object.values(pages).map((p) => [p.path, p.markdown]));

export const absoluteUrl = (href: string, toMarkdown = false): string => {
  if (!href.startsWith('/')) return href;
  const target = toMarkdown ? (markdownPaths.get(href) ?? href) : href;
  return `${site.url}${target}`;
};

const absolutizeLinks = (text: string): string =>
  text.replace(/\[([^\]]+)\]\((\/[^)]+)\)/g, (_, label: string, href: string) => `[${label}](${absoluteUrl(href, true)})`);

const pageHeader = (page: PageMeta): string =>
  [`# ${page.title}`, `> ${page.description}`, `Canonical URL: <${absoluteUrl(page.path)}>`].join('\n\n');

export const renderHomeMarkdown = (): string => {
  const experience = home.experience
    .map((e) => `- ${e.when} **${e.org}**  \n${e.role}`)
    .join('\n\n');

  const address = site.address.join('  \n');

  return [
    pageHeader(pages.home),
    ...home.bio.map(absolutizeLinks),
    '## Experience',
    experience,
    '## Outside Economics',
    ...home.outside,
    '## Contact',
    site.emailDisplay,
    address,
  ].join('\n\n') + '\n';
};

export const renderResearchMarkdown = (): string => {
  const papers = research.papers.flatMap((paper) => {
    const blocks = [
      `### ${paper.title}`,
      paper.status,
      absolutizeLinks(paper.abstract),
      paper.availability,
    ];
    if (paper.links.length > 0) {
      blocks.push(paper.links.map((l) => `[${l.label}](${absoluteUrl(l.href)})`).join(' '));
    }
    return blocks;
  });

  return [
    pageHeader(pages.research),
    '## Working Papers',
    ...papers,
    `## ${presentations.title}`,
    (presentations.items ?? []).map((item) => `- ${item}`).join('\n'),
    '## Research Interests',
    research.interests,
  ].join('\n\n') + '\n';
};

export const renderCvMarkdown = (): string => {
  const downloads = cvDownloads.map((d) => `[${d.label}](${absoluteUrl(d.href)})`).join(' ');

  const sections = cv.flatMap((section) => {
    const blocks = [`## ${section.title}`];
    if (section.text) {
      blocks.push(absolutizeLinks(section.text));
    }
    if (section.entries) {
      for (const entry of section.entries) {
        blocks.push(`### ${entry.title}`);
        blocks.push([entry.org, entry.place, entry.when].filter(Boolean).join(', '));
        if (entry.bullets?.length) {
          blocks.push(entry.bullets.map((b) => `- ${absolutizeLinks(b)}`).join('\n'));
        }
      }
    }
    if (section.items) {
      blocks.push(section.items.map((item) => `- ${absolutizeLinks(item)}`).join('\n'));
    }
    return blocks;
  });

  return [pageHeader(pages.cv), downloads, ...sections].join('\n\n') + '\n';
};

export const renderTaxMarkdown = (): string =>
  [
    pageHeader(pages.tax),
    tax.where,
    tax.intro,
    `## ${tax.salt.heading}`,
    ...tax.salt.text,
    `## ${tax.steps.heading}`,
    ...tax.steps.text,
    `## ${tax.checks.heading}`,
    ...tax.checks.text,
    tax.checks.rows.map((r) => `- **${r.figure}** ${r.result} (${r.size})`).join('\n'),
    tax.checks.after,
    `## ${tax.oregon.heading}`,
    ...tax.oregon.text,
  ].join('\n\n') + '\n';

export const renderLlmsTxt = (): string => {
  const entries = [
    ['About', pages.home],
    ['Research', pages.research],
    ['CV', pages.cv],
  ] as const;

  const sections = entries.flatMap(([label, page]) => [
    `## ${label}`,
    `- [${label}](${absoluteUrl(page.markdown)}): ${page.description}`,
  ]);

  return [`# ${site.name}`, `> ${personDescription}`, ...sections].join('\n\n') + '\n';
};
