/**
 * OBSIDIAN LABS SOFTWARE — selected projects.
 *
 * These are the studio's own products: real, publicly available websites.
 * Everything listed here is verifiable by visiting the link, so descriptions
 * state what the platform actually does and nothing beyond it.
 */

export type Project = {
  slug: string;
  name: string;
  tagline: string;
  url: string;
  /** Short category used on cards and filters. */
  category: string;
  /** Full category line used on the project detail row. */
  categories: string[];
  description: string;
  /** Capabilities that are visible in the live product. */
  capabilities: string[];
  /** Disciplines demonstrated — used as evidence of studio capability. */
  disciplines: string[];
  /** Screenshot captured from the live site, or null when unavailable. */
  image: string | null;
  /** Accessible description of the screenshot. */
  imageAlt: string;
  /** Champagne-family accent used for the card's category rule. */
  accent: string;
  status: "Live" | "Members only";
};

export const PROJECTS: Project[] = [
  {
    slug: "scriptura-atlas",
    name: "Scriptura Atlas",
    tagline: "Explore Scripture beyond translation.",
    url: "https://scriptura-atlas.netlify.app/",
    category: "Biblical research",
    categories: [
      "Biblical research",
      "Theology",
      "Historical research",
      "Digital knowledge platforms",
    ],
    description:
      "An independent biblical research platform that explores Scripture through its original Hebrew, Aramaic and Greek, sourced cross-references, historical context, manuscripts and African Christian visual heritage.",
    capabilities: [
      "Biblical library and Scripture exploration",
      "Original biblical languages",
      "Cross-references and interconnected passages",
      "Biblical people and historical context",
      "Manuscript research",
      "African Christian visual heritage",
      "Research articles with documented sources",
    ],
    disciplines: ["Research interface", "Reference data model", "Content architecture"],
    image: "/images/projects/scriptura-atlas.jpg",
    imageAlt:
      "Scriptura Atlas homepage: dark editorial layout with the heading “Explore Scripture beyond translation”, a search field and a reading statistics strip.",
    accent: "#c9ab77",
    status: "Live",
  },
  {
    slug: "sportivora",
    name: "Sportivora",
    tagline: "The complete world of sport.",
    url: "https://sportivora.netlify.app/",
    category: "Sports encyclopedia",
    categories: [
      "Sports encyclopedia",
      "Sports education",
      "Global sports intelligence",
    ],
    description:
      "An interconnected sports encyclopedia that helps beginners and seasoned enthusiasts understand disciplines, competitions, governing bodies, teams, athletes, records, rankings, transfers, rules and the business structures behind professional sport.",
    capabilities: [
      "Comprehensive sports encyclopedia",
      "Rules, terminology and technical explanations",
      "Global leagues and competitions",
      "Teams, clubs and franchises",
      "Athlete and player profiles",
      "Historical records and achievements",
      "Rankings and transfers",
      "Sports governance and business structures",
    ],
    disciplines: ["Encyclopedia information architecture", "Structured reference data", "Editorial design"],
    image: "/images/projects/sportivora.jpg",
    imageAlt:
      "Sportivora homepage: editorial sports reference layout with the headline “The Complete World of Sport”, a stadium photograph, and counts of disciplines, competitions and records.",
    accent: "#c26b4f",
    status: "Live",
  },
  {
    slug: "obsidian-atlas",
    name: "Obsidian Atlas",
    tagline: "One destination. Endless discovery.",
    url: "https://obsidian-atlas.netlify.app/",
    category: "Product discovery",
    categories: ["Product discovery", "Product research", "Retail intelligence"],
    description:
      "A universal product discovery platform for searching, exploring and comparing products across participating retailers, so a shopper can decide with confidence before visiting the retailer's own website to buy.",
    capabilities: [
      "Universal product search",
      "Product catalogues and categories",
      "Brand discovery",
      "Product information and specifications",
      "Product comparisons",
      "Retailer information and outbound links",
      "Trending and recently added products",
      "Saved products and discoveries",
    ],
    disciplines: ["Search experience", "Catalogue data model", "Comparison interface"],
    image: "/images/projects/obsidian-atlas.jpg",
    imageAlt:
      "Obsidian Atlas homepage: obsidian-black product search interface with the headline “Everything worth finding, in one place”, category chips and catalogue counts.",
    accent: "#9c8f74",
    status: "Live",
  },
  {
    slug: "econaxis",
    name: "Econaxis",
    tagline: "Global finance intelligence and reference.",
    url: "https://econaxis.netlify.app/",
    category: "Financial intelligence",
    categories: [
      "Global financial intelligence",
      "Financial education",
      "Economic research",
    ],
    description:
      "An independent financial intelligence and reference platform explaining how the global financial system operates — institutions, markets, instruments, quantitative finance, corporate and asset finance, economics, regulation, financial technology and professional careers.",
    capabilities: [
      "Global financial system education",
      "Financial institutions and company intelligence",
      "Markets and financial instruments",
      "Quantitative and corporate finance",
      "Asset and project finance",
      "Economics, regulation and financial technology",
      "Calculators and reference tools",
      "Professional finance careers and study pathways",
    ],
    disciplines: ["Topic-cluster content system", "Reference tooling", "Trust and citation design"],
    image: "/images/projects/econaxis.jpg",
    imageAlt:
      "Econaxis homepage: navy financial reference layout with the headline “Econaxis documents the structure of global finance”, a fifteen-division navigation bar and reference statistics.",
    accent: "#8fa6b8",
    status: "Live",
  },
  {
    slug: "software-development-society",
    name: "Software Development Society",
    tagline: "Learn. Build. Develop. Innovate.",
    url: "https://agent-6b0cede4ad95--software-development-society.netlify.app/",
    category: "Developer education",
    categories: [
      "Software development education",
      "Programming",
      "Student developer community",
    ],
    description:
      "A software development learning community helping students and aspiring developers gain practical programming experience — learning languages such as C#, working through exercises and projects, and collaborating with other developers.",
    capabilities: [
      "Programming education",
      "C# learning and practical exercises",
      "Other programming languages",
      "Software development projects",
      "Practical coding challenges",
      "Collaborative learning and developer resources",
      "Member registration and access",
    ],
    disciplines: ["Learning platform", "Membership and access control", "Community tooling"],
    image: null,
    imageAlt:
      "Software Development Society — a members-only programming education community, shown as a monogram card because the site is not publicly accessible.",
    accent: "#a89a7f",
    status: "Members only",
  },
];

export const projectBySlug = (slug: string) => PROJECTS.find((p) => p.slug === slug);

export const PROJECT_URL_LIST = PROJECTS.map((project) => ({
  "@type": "ListItem",
  position: PROJECTS.indexOf(project) + 1,
  item: {
    "@type": "WebSite",
    name: project.name,
    url: project.url,
    description: project.description,
  },
}));
