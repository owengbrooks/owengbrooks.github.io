// All of the site's text lives in src/data. Pages and the Markdown versions
// are both generated from it, so an edit here changes both.
// Inline markup in strings: *italic*, **bold**, [text](/page.html or https://...).

export const site = {
  url: 'https://owengbrooks.github.io',
  name: 'Owen Brooks',
  affiliation: 'Economics, University of Oregon',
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
  // Linked from the Legislative Revenue Office entry on the CV, not from the menu.
  tax: {
    title: 'Fifty-state income tax simulator — Owen Brooks',
    description:
      'How Owen Brooks built and checked a 2025 income tax simulator for the fifty states and D.C. at the Oregon Legislative Revenue Office.',
    path: '/tax-simulator.html',
    markdown: '/tax-simulator.md',
  },
};

export const home = {
  bio: [
    'I am an economics undergraduate at the University of Oregon, working on international trade and economic history. I am interested in pursuing a PhD in economics and working in policy.',
    'My [current paper](/research.html) is about the McKinley Tariff of 1890, which raised duties on manufactured goods but let raw sugar in free. I digitized novel historical trade data to estimate what the Act did to welfare.',
    'At the Oregon Legislative Revenue Office I built [a tool that estimates income tax in all fifty states](/tax-simulator.html). In summer 2027 I will join the Federal Reserve Bank of New York as a Summer Research Analyst.',
  ],
  experience: [
    { when: 'Summer 2027', org: 'Federal Reserve Bank of New York', role: 'Incoming Summer Research Analyst, Research Group (International Studies)' },
    { when: 'Nov 2026 – Present', org: 'University of Oregon Information Services', role: 'AI Chatbot Development Intern' },
    { when: 'Aug – Oct 2026', org: 'Oregon Legislative Revenue Office', role: 'Economic Research Intern' },
    { when: 'Jun – Sep 2025', org: 'Center for Undergraduate Research and Engagement, University of Oregon', role: 'CURE Fellow. Competitive grant for independent economics research, supervised by Prof. Woan Foong Wong' },
  ],
  // The try-it line under the first paragraph. Meanings, grammar, senses and the model's
  // pick are what Rhapsodos shows for Odyssey 1.1, shortened. Senses are from Liddell, Scott and Jones.
  line: {
    label: 'Homer, Odyssey 1.1. Press a word for its meaning.',
    first: 4,
    words: [
      { word: 'ἄνδρα', meaning: 'a man', grammar: 'noun, accusative: what the Muse is to tell of' },
      { word: 'μοι', meaning: 'to me', grammar: 'pronoun, dative: who is to be told' },
      { word: 'ἔννεπε', meaning: 'tell', grammar: 'verb, present imperative: a command' },
      { word: 'μοῦσα', meaning: 'Muse', grammar: 'noun, vocative: the one spoken to' },
      {
        word: 'πολύτροπον',
        meaning: 'much-turned',
        grammar: 'adjective, accusative: describes ἄνδρα',
        senses: [
          { text: 'much-turned: much-travelled, much-wandering', note: 'My model’s pick, 85% sure. Not checked by a person.' },
          { text: 'turning many ways: versatile, wily' },
          { text: 'fickle' },
          { text: 'changeful, complicated (of diseases)' },
          { text: 'various, manifold' },
        ],
      },
      { word: 'ὃς', meaning: 'who', grammar: 'pronoun, nominative: the man' },
      { word: 'μάλα', meaning: 'very', grammar: 'adverb: strengthens πολλὰ' },
      { word: 'πολλὰ', meaning: 'much', grammar: 'adverb: goes with πλάγχθη, “wandered”, in the next line' },
    ],
    // Samuel Butler, 1900. A number marks the Greek word (counting from 0) that a phrase answers to.
    translation: [
      { text: 'Tell', of: [2] },
      { text: ' ' },
      { text: 'me', of: [1] },
      { text: ', ' },
      { text: 'O Muse', of: [3] },
      { text: ', of that ' },
      { text: 'ingenious', of: [4] },
      { text: ' ' },
      { text: 'hero', of: [0] },
      { text: ' ' },
      { text: 'who', of: [5] },
      { text: ' travelled ' },
      { text: 'far and wide', of: [6, 7] },
    ],
    source: 'Odyssey 1.1, translated by Samuel Butler.',
    link: 'Keep reading on Rhapsodos',
    href: 'https://rhapsodos.org/read/homer-odyssey/1',
  },
  outside: [
    'I like reading old books in the languages they were written in, so I built [Rhapsodos](https://rhapsodos.org/), a library and reader for them. It has more than 19,000 works in 50 languages, and in most of them you can press a word to see what it means. It is still a work in progress.',
    'A Greek or Latin word can have many senses, so I am training a model to pick the one that fits the line. On Greek from books held out of training, by authors it had seen, its first pick is right 66% of the time and the right sense is in its top three 91% of the time.',
  ],
};

export const research = {
  papers: [
    {
      id: 'mckinley-tariff',
      title: 'The McKinley Tariff of 1890: Revenue and Protection',
      status: 'In progress, 2026',
      abstract:
        'The McKinley Tariff, a canonical protectionist episode in U.S. economic history, raised duties on manufactured goods yet removed the duty on raw sugar, one of the largest sources of customs revenue. The average tariff rate masks heterogeneity: on all imports it fell by 7.9 percentage points while on dutiable imports it rose by 4.4. To capture this heterogeneity, I digitize tariff-line-level U.S. trade data and tariff rates for 1889-90 and use them to calibrate a multi-sector model with input-output links in which tariff revenue is rebated to households. The Act lowered welfare by between 0.24 and 0.62 percent across conventional trade elasticities. The Act’s sugar clause raised real wages, but the lost tariff revenue offset all gains.',
      availability: 'Draft available on request.',
      links: [{ label: 'Slides (PDF)', href: '/owenbrooks_mckinley_slides.pdf' }],
    },
  ],
  // Also the Research Interests section of the CV page.
  interests:
    'International trade, economic history, trade and industrial policy, global value chains, political economy of trade protection, quantitative trade models (Eaton-Kortum, input-output), public finance',
};

// Figure titles and notes are taken from the December 2026 slides.
export const figures = {
  schedule: {
    title: 'The Tariff Schedule, Line by Line',
    note: 'Each circle is a tariff line; area proportional to 1889–90 imports. Rates are duties paid as a share of import value, fiscal 1890 and 1892; many duties were set in cents, so prices moved them too. Steady: within 2 points. 4 lines above 100% are only in the list.',
    groups: {
      F: 'Food, drink and tobacco',
      T: 'Textiles and clothing',
      M: 'Metals and machinery',
      C: 'Chemicals, oils and dyes',
      G: 'Glass, stone and coal',
      L: 'Leather, hides and furs',
      W: 'Wood, paper and books',
      O: 'Other goods',
    },
  },
  aggregate: {
    title: 'The Aggregate Tariff Hides McKinley',
    note: 'Fiscal years ending June 30. Points: FY1890 and FY1892. Source: Historical Statistics of the United States (1975), series U 207-212.',
  },
  welfare: {
    title: 'McKinley’s Effect on Welfare',
    note: 'Change in U.S. welfare from the 1890 Act, in percent, from a 20-sector model with input-output links. Each value is a solution of the model. The trade elasticity measures how strongly imports respond to tariffs; 2.6 is the baseline. Tariff rates are those written in the 1883 and 1890 Acts, valued at 1889–90 prices; the line-by-line chart on the homepage uses duties actually collected, so its rates differ. Other income is the trade balance, plus the revenue of 1890 when the change in revenue does not reach households.',
  },
  trade: {
    title: 'U.S. Trade by Country, 1890',
    note: 'Fiscal year ending June 30, 1890. Lines widen with the square root of value. Each takes the shortest way along published shipping lanes, and a straight line inland, between a place and the customs district that recorded the goods, which is where they entered or left the country, not where they were made or used. The source does not divide districts by good, so a single good is drawn to each place’s busiest one. Exports are domestic merchandise. Totals include about $3 million of imports and $2 million of exports from “all other” places, not on the map. Trade: Foreign Commerce and Navigation of the United States, 1890. Borders in 1890: CShapes 2.0; states and territories, Newberry Library; British Columbia, Statistics Canada. Shipping lanes: Oak Ridge National Laboratory and Eurostat, leaving out canals dug after 1890.',
    // Millions of dollars, as printed in the source.
    totals: { i: 789.3, e: 845.3 },
  },
  sugar: {
    note: 'Sugar imports by grade, 1889 and 1890. Foreign Commerce and Navigation of the United States, 1890, p. 718. Scan: HathiTrust, University of Michigan.',
    alt: 'Lines from a printed table in the 1890 volume of Foreign Commerce and Navigation of the United States: sugar imports by polariscope test, with rates of duty, quantities, values and duties.',
  },
};

export const tax = {
  title: 'Fifty-State Income Tax Simulator',
  where: 'Oregon Legislative Revenue Office, August – October 2026',
  intro:
    'At the Legislative Revenue Office I built a tool that gives a household’s 2025 income tax in every state and D.C. It covers 17,340 kinds of household, at any wage up to $500,000. The tax rules come from [PolicyEngine US](https://policyengine.org/us), an open-source model of federal and state tax law. My work was turning a slow model into instant answers, and finding out how far those answers can be trusted.',
  curves: {
    title: 'State Income Tax by Wages, 2025',
    note: 'For a renter with wage income only, one earner, children aged 10. Each line is a state. Below zero, credits exceed tax and the state pays the household. Circles mark jumps of $50 or more on a single dollar of wages. Maryland includes its county tax. Computed with PolicyEngine US 1.779.3.',
  },
  salt: {
    heading: 'SALT',
    text: [
      'People who itemize can deduct the state and local taxes they paid from their federal income. That is the SALT deduction, and it means a higher state tax comes with a lower federal one.',
      'It starts only when those taxes are worth more than the standard deduction, $15,750 for a single person, and it stops at a cap, $40,000 in 2025. So the same salary owes different federal tax in different states. At $500,000 of wages, an Oregonian pays $8,488 less federal tax than a Texan. So does a Californian, because both are over the cap.',
    ],
    title: 'Federal Tax Saved by the SALT Deduction, 2025',
    cap: 'The most the $40,000 cap allows',
    note: 'For a single renter with wage income only and nothing else to deduct. Each line is a state. Owners also deduct property tax, so they start sooner and reach the cap sooner. The cap shrinks above $500,000.',
  },
  steps: {
    heading: 'Finding every jump',
    text: [
      'The simple way to make a tax model fast is to price every $1,000 of income and draw straight lines between the answers. That fails wherever a credit ends abruptly, because the straight line turns a sudden jump into a gentle slope.',
      'So I priced every household at every $25 of income, found each place the tax rate changed, and priced those stretches again dollar by dollar. That located 2.5 million changes of rate. Between them the tax is a straight line, so the tool stores only where each line starts and its slope.',
    ],
    title: 'In Maine, the 50,000th dollar of wages costs $300',
    note: 'State income tax for a single filer with no children, by wages, 2025.',
    grid: 'Priced every $1,000, the jump looks like a slope',
    exact: 'Priced to the dollar, it is a jump',
  },
  checks: {
    heading: 'Checking it',
    text: [
      'There are two ways for a figure to be wrong: the tool can misstate the model, or the model can misstate the law. I tested them separately. For the second I used TAXSIM, the tax calculator run by the National Bureau of Economic Research.',
    ],
    rows: [
      { figure: '$1.56', result: 'Largest error in state tax, tool against PolicyEngine. In federal tax, $2.96.', size: '346,817,340 incomes, 2025' },
      { figure: '89.8%', result: 'Federal tax agrees to the dollar, PolicyEngine against TAXSIM.', size: '1,785 households, 2022' },
      { figure: '$16', result: 'Median difference in state tax, PolicyEngine against TAXSIM. 44.9% agree within $10.', size: '1,785 households, 2022' },
    ],
    after:
      'All but one of the federal differences trace to a documented cause. The state differences do not all: 788 households are not yet traced, so I would not quote a state figure as settled law. TAXSIM accepts no year after 2023, so the 2025 figures have no outside check.',
  },
  oregon: {
    heading: 'Changing Oregon’s law',
    text: [
      'A stored answer cannot say what happens if the law changes. For Oregon I separated the calculation in two: the federal figures that Oregon’s return reads, which are stored, and Oregon’s own 2025 income tax, which is written out as code and runs on top of them. Change a bracket, a credit or the federal tax subtraction, and thirty example households are priced again at once.',
      'Under current law, that code matches PolicyEngine’s Oregon tax at all 8,181,684 incomes tested, to within two cents.',
    ],
  },
};
