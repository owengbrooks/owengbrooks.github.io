// All of the site's text lives in src/data. Pages and the Markdown versions
// are both generated from it, so an edit here changes both.
// Inline markup in strings: *italic*, **bold**, [text](/page.html or https://...).

export const site = {
  url: 'https://owengbrooks.github.io',
  name: 'Owen Brooks',
  affiliation: 'Economics · University of Oregon',
  email: 'obrooks@uoregon.edu',
  emailDisplay: 'obrooks [at] uoregon.edu',
  address: ['Department of Economics', '1285 University of Oregon', 'Eugene, OR 97403'],
  links: [
    { label: 'Email', href: 'mailto:obrooks@uoregon.edu' },
    { label: 'LinkedIn', href: 'https://linkedin.com/in/owen-brooks1' },
    { label: 'GitHub', href: 'https://github.com/owengbrooks' },
  ],
  // Linked only from the footer, and kept out of search engines, the sitemap and llms.txt.
  misc: { label: 'Misc', href: '/misc.html' },
  nav: [
    { label: 'About', href: '/' },
    { label: 'Research', href: '/research.html' },
    { label: 'CV', href: '/cv.html' },
  ],
};

// Summary used in the homepage's structured data and in llms.txt.
export const personDescription =
  'Owen Brooks is an economics undergraduate at the University of Oregon. Brooks researches international trade and economic history, with a particular interest in global value chains, economic geography, and the political economy of trade policy. Current research examines the heterogeneous tariff schedule of the McKinley Tariff of 1890 and estimates its welfare effects using a multi-sector input-output model and new historical data. Brooks is an AI Chatbot Development Intern with University of Oregon Information Services and Vice-President of the University of Oregon Undergraduate Law Association, and will join the Federal Reserve Bank of New York in summer 2027 as a Summer Research Analyst in the Research Group (International Studies).';

export const pages = {
  home: {
    title: 'Owen Brooks — Economics, University of Oregon',
    description:
      'Owen Brooks is an economics undergraduate at the University of Oregon researching international trade and economic history.',
    path: '/',
    markdown: '/index.md',
  },
  research: {
    title: 'Research — Owen Brooks',
    description:
      'Research by Owen Brooks: a working paper on revenue, protection and welfare under the McKinley Tariff of 1890, using newly digitized tariff-line data and a multi-sector model.',
    path: '/research.html',
    markdown: '/research.md',
  },
  cv: {
    title: 'CV — Owen Brooks',
    description:
      'CV and résumé of Owen Brooks, economics undergraduate at the University of Oregon: education, research and professional experience, presentations, and skills.',
    path: '/cv.html',
    markdown: '/cv.md',
  },
};

export const home = {
  bio: [
    'I am an economics undergraduate at the University of Oregon. My research is in international trade and economic history. I have a particular interest in global value chains, economic geography, and the political economy of trade policy. I am working towards attaining a PhD in economics.',
    'My current research examines the heterogeneous tariff schedule of the McKinley Tariff and estimates its welfare effects using a multi-sector input-output model and new historical data. You can read the abstract [here](/research.html).',
    'In summer 2027 I will join the Federal Reserve Bank of New York as a Summer Research Analyst in the Research Group (International Studies). Previously, I was an Economic Research Intern at the Oregon Legislative Revenue Office, where I built tax microsimulation software that estimates personal income tax liability across the fifty states.',
  ],
  experience: [
    { when: 'Summer 2027', org: 'Federal Reserve Bank of New York', role: 'Incoming Summer Research Analyst, Research Group (International Studies)' },
    { when: 'Nov 2026 – Present', org: 'University of Oregon Information Services', role: 'AI Chatbot Development Intern' },
    { when: 'Aug – Oct 2026', org: 'Oregon Legislative Revenue Office', role: 'Economic Research Intern' },
    { when: 'Jun – Sep 2025', org: 'Center for Undergraduate Research and Engagement, University of Oregon', role: 'CURE Fellow. Competitive grant for independent economics research, supervised by Prof. Woan Foong Wong' },
  ],
};

export const research = {
  papers: [
    {
      id: 'mckinley-tariff',
      title: 'The McKinley Tariff of 1890: Revenue and Protection',
      status: 'In progress · 2026',
      abstract:
        'The McKinley Tariff, a canonical protectionist episode in U.S. economic history, raised duties on manufactured goods yet removed the duty on raw sugar, one of the largest sources of customs revenue. The average tariff rate masks heterogeneity: on all imports it fell by 7.9 percentage points while on dutiable imports it rose by 4.4. To capture this heterogeneity, I digitize tariff-line-level U.S. trade data and tariff rates for 1889-90 and use them to calibrate a multi-sector model with input-output links in which tariff revenue is rebated to households. The Act lowered welfare by between 0.24 and 0.62 percent across conventional trade elasticities. The Act’s sugar clause raised real wages, but the lost tariff revenue offset all gains.',
      availability: 'Draft available on request.',
      links: [{ label: 'Slides (PDF)', href: '/owenbrooks_mckinley_slides.pdf' }],
    },
  ],
  interests:
    'International trade · historical tariff policy · global value chains · political economy of trade protection · long-run consequences of industrial policy',
};

// Figure titles and notes are taken from the December 2026 slides.
export const figures = {
  schedule: {
    title: 'The Tariff Schedule, Line by Line',
    note: 'Each circle is a tariff line; area proportional to 1889–90 imports. 5 lines above 100% not shown ($8M).',
  },
  aggregate: {
    title: 'The Aggregate Tariff Hides McKinley',
    note: 'Fiscal years ending June 30. Points: FY1890 and FY1892. Source: Historical Statistics of the United States (1975), series U 207-212.',
  },
  sugar: {
    note: 'Sugar imports by grade, 1889 and 1890. Foreign Commerce and Navigation of the United States, 1890, p. 718. Scan: HathiTrust, University of Michigan.',
    alt: 'Lines from a printed table in the 1890 volume of Foreign Commerce and Navigation of the United States: sugar imports by polariscope test, with rates of duty, quantities, values and duties.',
  },
};
