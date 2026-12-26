export interface CvEntry {
  title: string;
  org: string;
  place?: string;
  when: string;
  bullets?: string[];
}

export interface CvSection {
  title: string;
  text?: string;
  entries?: CvEntry[];
  items?: string[];
}

export const cvDownloads = [
  { label: 'Curriculum Vitae (PDF)', href: '/owenbrooks_CV.pdf' },
  { label: 'Résumé (PDF)', href: '/owenbrooks_resume.pdf' },
];

// Shown on both the CV and Research pages.
export const presentations: CvSection = {
  title: 'Presentations',
  items: [
    '“The McKinley Tariff of 1890: Revenue and Protection.” Trade Reading Group, University of Oregon, Eugene, OR. December 2026.',
    '“The McKinley Tariff of 1890: Input-Output Amplification and Sectoral Reallocation.” Graduate Trade Reading Group, Department of Economics, University of Oregon, Eugene, OR. 2025–2026.',
    '“Legal History of the Venezuela-Guyana Essequibo Border Dispute.” University of Oregon Spring Undergraduate Research Symposium, Eugene, OR. May 2025.'
  ]
};

export const cv: CvSection[] = [
  {
    title: 'Education',
    entries: [
      {
        title: 'University of Oregon',
        org: 'Bachelor of Science in Economics',
        place: 'Eugene, OR',
        when: 'Expected June 2028',
        bullets: [
          'GPA: 4.0/4.0 (Unweighted), 4.2/4.3 (Internal UO Scale)',
          "Honors: Dean's List, All Terms (Fall 2024 – Present)"
        ]
      },
      {
        title: 'London School of Economics and Political Science',
        org: 'Summer School, Economics and Data Science',
        place: 'London, UK',
        when: 'June – August 2026',
        bullets: [
          'Applied Econometrics and Big Data (EC320): A+; International Economics (EC351): A; AI and Deep Learning (ME324): A'
        ]
      }
    ]
  },
  {
    title: 'Research Interests',
    text: 'Quantitative international trade, global value chains, economic history, U.S. trade policy, Eaton-Kortum trade models, input-output linkages, public finance'
  },
  {
    title: 'Publications: Working Papers',
    items: [
      'Brooks, O. “The McKinley Tariff of 1890: Revenue and Protection.” Working Paper, University of Oregon, 2026. *(Writing sample available upon request.)*'
    ]
  },
  presentations,
  {
    title: 'Grants & Fellowships',
    entries: [
      {
        title: 'CURE Fellow',
        org: 'Center for Undergraduate Research and Engagement, University of Oregon',
        when: 'Summer 2025',
        bullets: [
          'Competitive grant awarded to conduct independent economics research; produced working paper applying Caliendo–Parro (2015) to novel historical tariff-line data'
        ]
      }
    ]
  },
  {
    title: 'Research Experience',
    entries: [
      {
        title: 'Summer Research Analyst',
        org: 'Federal Reserve Bank of New York, Research Group – International Studies',
        place: 'New York, NY',
        when: 'Incoming: Summer 2027'
      },
      {
        title: 'Economic Research Intern',
        org: 'Oregon Legislative Revenue Office',
        place: 'Salem, OR',
        when: 'August 2026 – October 2026',
        bullets: [
          'Developed Python-based [tax microsimulation software](/tax-simulator.html) to estimate personal income tax liability across all 50 states, supporting nonpartisan revenue analysis and interstate tax policy comparisons for the Oregon Legislature',
          'Translated state statutory tax code — brackets, deductions, exemptions, and credits — into maintainable, validated calculation logic',
          'Drafted an official LRO memo on AI application programming interfaces (APIs), edited and issued by the Legislative Revenue Officer; briefed legislative staff on the technical details to inform AI legislation',
          'Supervised by Chris Allanach, Legislative Revenue Officer'
        ]
      },
      {
        title: 'CURE Fellow – Economics Research',
        org: 'Department of Economics, University of Oregon',
        place: 'Eugene, OR',
        when: 'June – September 2025',
        bullets: [
          'Engineered OCR pipeline using AWS Textract with machine learning classification to extract and structure commodity-level trade data from 19th-century government publications, automating digitization of thousands of tariff-line records from scanned primary sources',
          'Constructed novel tariff-line level U.S. trade dataset from *Foreign Commerce and Navigation of the United States* (1880–1900), digitizing commodity-level bilateral flows not previously available in digital form',
          'Calibrated Caliendo–Parro (2015) multi-sector Ricardian trade model to 20 sectors using 1890 U.S. Census of Manufacturing production data and newly digitized tariff schedules; estimated counterfactual aggregate welfare effects under a small open economy assumption',
          'Identified structural heterogeneity in the McKinley Tariff schedule — diverging sectoral rate changes masked by import-weighted aggregates — and traced input-output amplification to upstream sectors on the statutory free list',
          'Validated tariff wedge estimates via OLS regression; computed counterfactual price indices via hat algebra fixed-point iteration',
          'Supervised by Prof. Woan Foong Wong, Associate Professor of Economics'
        ]
      }
    ]
  },
  {
    title: 'Professional Experience',
    entries: [
      {
        title: 'AI Chatbot Development Intern',
        org: 'University of Oregon Information Services, Customer Experience & AI',
        place: 'Eugene, OR',
        when: 'November 2026 – Present',
        bullets: [
          'Built a retrieval-augmented generation (RAG) pipeline that indexes a large corpus of preapproved UO websites, combining token-based chunking, local embedding models, and reranking to ground a local LLM',
          'Assist the AI Solutions Architect on machine learning projects, including an early-warning system for students at risk of failing a course and a tool that checks campus syllabi for AI vulnerabilities',
          'Selected through the Strategic Finance & Administration Accelerator; supervised by Jonathan Roig, AI Solutions Architect'
        ]
      }
    ]
  },
  {
    title: 'Leadership & Service',
    entries: [
      {
        title: 'Peer Mentor',
        org: 'Global Engagement Academic Residential Community (GE ARC), University of Oregon',
        when: 'September 2025 – June 2026',
        bullets: [
          'Provided academic mentorship to students in the Global Engagement living-learning community, connecting residents to research opportunities and faculty programs as a former GE ARC resident'
        ]
      },
      {
        title: 'Vice-President',
        org: 'University of Oregon Undergraduate Law Association',
        place: 'Eugene, OR',
        when: 'September 2024 – Present',
        bullets: [
          'Coordinate operations for one of the largest student organizations on campus; manage meetings with 80+ attendees, communications, and member records',
          'Collaborate with executive board to organize events, guest speaker sessions, and law school preparation workshops'
        ]
      }
    ]
  },
  {
    title: 'Skills',
    items: [
      '**Technical:** General equilibrium calibration, Caliendo–Parro/Eaton–Kortum trade modeling, tax microsimulation, applied econometrics and big-data methods, deep learning, global value chain analysis, counterfactual analysis, input-output analysis, structural gravity estimation, OLS regression, historical data digitization',
      '**Software:** Python (Pandas, PyTorch, SciPy), R, LaTeX, Bash, Linux, AWS (Textract), Stata (in progress), GTAP (working knowledge), Microsoft Excel',
      '**Languages:** English (native)'
    ]
  },
  {
    title: 'References',
    items: [
      'Woan Foong Wong, Associate Professor, Department of Economics, University of Oregon',
      'Anca Cristea, Associate Professor, Department of Economics, University of Oregon',
      'Chris Allanach, Legislative Revenue Officer, Oregon Legislative Revenue Office'
    ]
  }
];
