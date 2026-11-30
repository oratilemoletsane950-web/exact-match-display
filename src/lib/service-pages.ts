/**
 * Dedicated service pages.
 *
 * Each entry is a standalone, indexable page with its own title, description,
 * URL and body copy. Content describes only work the studio actually offers;
 * no client counts, certifications or outcomes are asserted.
 */

export type ServicePage = {
  slug: string;
  /** Short name used in navigation and cross-links. */
  name: string;
  title: string;
  metaTitle: string;
  metaDescription: string;
  intro: string;
  /** Search terms the page is written to answer. */
  intent: string[];
  sections: Array<{ heading: string; paragraphs: string[]; bullets?: string[] }>;
  deliverables: string[];
  faqs: Array<{ q: string; a: string }>;
  relatedProjects: string[];
};

export const SERVICE_PAGES: ServicePage[] = [
  {
    slug: "custom-software-development",
    name: "Custom software development",
    title: "Custom software development",
    metaTitle: "Custom Software Development Company | Obsidian Labs Software",
    metaDescription:
      "Custom software development from Obsidian Labs Software in Bloemfontein — business systems, booking engines, CRM, inventory and client portals built around how your team actually works.",
    intro:
      "Software built for the way your business already works, rather than a licence you have to work around. We scope, design and build the system, migrate the data and train the people who use it every day.",
    intent: [
      "custom software development",
      "custom software development South Africa",
      "business software development",
      "software development company Bloemfontein",
    ],
    sections: [
      {
        heading: "When custom software is the right answer",
        paragraphs: [
          "Off-the-shelf software is the correct choice until it is not. The moment a business runs on a spreadsheet that three people maintain by hand, or a booking process that lives partly in email and partly in a notebook, the cost of the workaround usually exceeds the cost of the system.",
          "We start by mapping the process as it actually runs — including the exceptions nobody documented — then replace the fragile parts first. The business keeps operating while the new system earns its place.",
        ],
      },
      {
        heading: "What we build",
        paragraphs: [
          "Most engagements fall into a small number of shapes: a booking or reservation engine, a CRM or client record system, stock and order management, quotations and invoicing, a reporting dashboard, or a portal where clients, tenants or members can see their own information.",
          "Every build includes the unglamorous parts that decide whether it survives: roles and permissions, an audit trail of who changed what, backups, and an interface designed for the person doing the task forty times a day.",
        ],
        bullets: [
          "Booking and reservation systems",
          "CRM, client and matter management",
          "Inventory, stock and order control",
          "Quotations, invoicing and payment reconciliation",
          "Client, tenant and member portals",
          "Reporting dashboards and operational reporting",
          "Integrations with payments, messaging, accounting and existing systems",
          "Migration away from spreadsheets and legacy tools",
        ],
      },
      {
        heading: "How the engagement runs",
        paragraphs: [
          "A short discovery conversation, then a fixed-scope proposal with milestones. Design and build are reviewed in stages on real devices, so problems surface while they are still cheap to fix. Launch includes a handover of the repository, documentation and a training session.",
          "We work from Bloemfontein and deliver remotely across South Africa. In-person workshops in the Free State and Gauteng are arranged when the work benefits from them.",
        ],
      },
    ],
    deliverables: [
      "Process mapping and requirements document",
      "Data model and system architecture",
      "Interface design for daily operators",
      "Production build with staged review",
      "Data migration and staff training",
      "Handover, documentation and an optional care plan",
    ],
    faqs: [
      {
        q: "How long does a custom system take to build?",
        a: "A focused internal system usually takes eight to sixteen weeks. The variable is integrations and data migration rather than screen count, so the proposal states which of those are included.",
      },
      {
        q: "Can you take over a system someone else built?",
        a: "Often, yes. We review the codebase, the infrastructure and the documentation first, and report honestly if maintaining it would cost more than replacing the parts that are fragile.",
      },
      {
        q: "Do we own the software?",
        a: "On final payment you own the code and design files, subject to the licences of third-party libraries used. We hand over the repository and documentation.",
      },
    ],
    relatedProjects: ["econaxis", "scriptura-atlas"],
  },
  {
    slug: "website-development",
    name: "Website development",
    title: "Website development",
    metaTitle: "Website Development Company South Africa | Obsidian Labs Software",
    metaDescription:
      "Website development in Bloemfontein and across South Africa — fast, accessible corporate, hospitality and commerce sites with booking, catalogues and search-ready structure built in.",
    intro:
      "Websites that carry the business properly: considered design, fast pages on mobile networks, and a structure search engines can read. Built by the same people who design them.",
    intent: [
      "website development company",
      "website development South Africa",
      "website design Bloemfontein",
      "business website development",
    ],
    sections: [
      {
        heading: "Design that is composed, not decorated",
        paragraphs: [
          "Every project starts with a design system: a type scale, a palette, spacing rhythm and a set of components. Pages are then composed from that system, which is why the tenth page looks like it belongs to the first, and why the site still holds together two years later.",
          "Photography, restraint and hierarchy do most of the work. Motion is used to guide attention, never to delay it.",
        ],
      },
      {
        heading: "Engineering that survives contact with real networks",
        paragraphs: [
          "South African traffic is mostly mobile and often not fast. We compress imagery, load fonts deliberately, render pages on the server and keep JavaScript to what the page genuinely needs. Core Web Vitals are treated as a design constraint, not a launch-week check.",
          "Semantic HTML, correct heading order, descriptive alt text, keyboard navigation and colour contrast are part of every build. Accessibility is cheaper to design in than to retrofit.",
        ],
        bullets: [
          "Corporate and marketing websites",
          "Hospitality, lodge and guesthouse sites",
          "Online stores with local payment gateways",
          "Editorial, portfolio and brand platforms",
          "Multilingual and multi-region structures",
          "Website redesigns and design systems",
          "Migration off page builders where they have become a liability",
        ],
      },
      {
        heading: "Search structure from the first page",
        paragraphs: [
          "Each indexable page gets a unique title and description, one clear heading, a canonical URL and appropriate structured data. The sitemap and robots rules are generated from the real page list rather than hand-maintained.",
          "We do not promise rankings. We remove the technical reasons a good page would fail, and we tell you plainly that content and reputation do the rest over months.",
        ],
      },
    ],
    deliverables: [
      "Information architecture and page map",
      "Bespoke visual design across desktop and mobile",
      "Production front-end and content build",
      "Metadata, structured data, sitemap and analytics",
      "Performance and accessibility pass",
      "Launch, handover and care plan",
    ],
    faqs: [
      {
        q: "How much does a website cost in South Africa?",
        a: "A focused business website typically starts in the low tens of thousands of rand; a site with booking, catalogue or commerce behind it costs more because of the systems involved. We quote a fixed scope after a short discovery conversation.",
      },
      {
        q: "Do you build on WordPress or a page builder?",
        a: "We build bespoke front ends on a design system. Where a client needs to edit content themselves we add a content layer they can operate, rather than handing over a page builder that slowly erodes the design.",
      },
      {
        q: "Will the site work on a slow connection?",
        a: "That is a design target, not an afterthought. Pages are server-rendered, images are sized and compressed, and we test on throttled mobile connections before launch.",
      },
    ],
    relatedProjects: ["sportivora", "obsidian-atlas"],
  },
  {
    slug: "web-application-development",
    name: "Web application development",
    title: "Web application development",
    metaTitle: "Web Application Development | Obsidian Labs Software",
    metaDescription:
      "Web application development for customer portals, member platforms and internal tools — authenticated, role-based applications built to run on serverless infrastructure.",
    intro:
      "Applications that live in the browser: customer portals, member platforms, dashboards and internal tools where people sign in, do real work and expect it to be fast.",
    intent: [
      "web application development",
      "web application developers",
      "custom web app development South Africa",
      "client portal development",
    ],
    sections: [
      {
        heading: "Built around the task, not the feature list",
        paragraphs: [
          "A web application is a sequence of tasks someone repeats. We start from those tasks — the record they need to find, the decision they need to make, the thing they need to send — and design the shortest honest path to each one.",
          "That usually removes screens rather than adding them, and it is why an application with fewer features often gets used more.",
        ],
      },
      {
        heading: "Accounts, permissions and data that stay correct",
        paragraphs: [
          "Authentication, session handling, roles and audit logs are the parts users never notice and businesses cannot do without. We scope data access to the signed-in user on the server, never to an identifier supplied by the browser.",
          "Personal and commercial data is treated as something we are custodians of: encrypted transport, least-privilege access, no secrets in client code, and a clear retention position written down before launch.",
        ],
        bullets: [
          "Customer and client portals",
          "Member platforms with registration and access control",
          "Internal operational tools and admin consoles",
          "Dashboards and reporting applications",
          "Progressive web applications with offline behaviour",
          "Multi-tenant platforms with per-tenant data isolation",
        ],
      },
      {
        heading: "Modern delivery without the novelty tax",
        paragraphs: [
          "We build on a current, well-supported stack with server rendering and typed data boundaries, deploy to managed infrastructure and keep the operational surface small enough that a small studio can support it properly.",
          "Nothing is adopted because it is fashionable. Every dependency has to earn its place in the maintenance budget you will be paying after launch.",
        ],
      },
    ],
    deliverables: [
      "Application scope and user journeys",
      "Data model, roles and permission matrix",
      "Interface design and clickable prototype",
      "Build with staged review environments",
      "Security and accessibility review",
      "Deployment, monitoring and handover",
    ],
    faqs: [
      {
        q: "Can you add accounts to an existing website?",
        a: "Yes. We review the current stack first, then either extend it or replace the parts that cannot support authenticated, role-based behaviour.",
      },
      {
        q: "Do you build mobile apps too?",
        a: "We build iOS and Android applications and progressive web apps. Many clients start with a web application, because it ships faster and works on every device, then add a native app once usage justifies it.",
      },
      {
        q: "Where is the data stored?",
        a: "In a managed database chosen for the project, with backups and access control. The proposal names the provider and the region before work begins.",
      },
    ],
    relatedProjects: ["software-development-society", "obsidian-atlas"],
  },
  {
    slug: "saas-development",
    name: "SaaS and digital product development",
    title: "SaaS and digital product development",
    metaTitle: "SaaS & Digital Product Development | Obsidian Labs Software",
    metaDescription:
      "Digital product development from idea to launched SaaS — product definition, multi-tenant architecture, billing, onboarding and the analytics needed to improve what you shipped.",
    intro:
      "Product work, not just project work: taking an idea through definition, a first release people can pay for, and the iterations that follow once real users arrive.",
    intent: [
      "SaaS application development",
      "digital product development",
      "software product development South Africa",
      "build a SaaS platform",
    ],
    sections: [
      {
        heading: "Start with the smallest honest product",
        paragraphs: [
          "Most first releases fail by trying to be the finished platform. We identify the one job the product must do better than the current workaround, ship that properly, and measure whether people return before building the second thing.",
          "That means saying no to features early, and being explicit about which assumptions the first release is testing.",
        ],
      },
      {
        heading: "The parts that make it a product rather than a demo",
        paragraphs: [
          "SaaS needs more than an interface: tenant isolation, subscription and billing states, onboarding, usage limits, transactional email, support paths and a way to see what users actually do.",
          "We design those in from the start, because retrofitting billing or tenancy into a single-tenant build is one of the most expensive mistakes a young product can make.",
        ],
        bullets: [
          "Product definition, positioning and scope",
          "Multi-tenant data architecture",
          "Subscription billing and plan enforcement",
          "Onboarding, invitations and role management",
          "Transactional email and notification flows",
          "Product analytics and feedback capture",
          "Public marketing site and documentation",
        ],
      },
      {
        heading: "After launch is where the product is made",
        paragraphs: [
          "The first release is a hypothesis. We stay for the measurement: which screens are abandoned, which features are used, which support questions repeat. Those answers decide the next release, not opinion.",
          "Engagements can be fixed-scope to first revenue, or a continuing product partnership with a monthly release rhythm.",
        ],
      },
    ],
    deliverables: [
      "Product brief and release scope",
      "Clickable prototype and usability review",
      "Multi-tenant application build",
      "Billing, onboarding and transactional email",
      "Analytics and error monitoring",
      "Launch, iteration plan and handover",
    ],
    faqs: [
      {
        q: "Do you work with founders who are not technical?",
        a: "Frequently. The first conversations are about the customer and the commercial model, and every technical decision is explained in terms of what it costs and what it unlocks.",
      },
      {
        q: "Can you take a prototype to production?",
        a: "Yes, if the prototype's architecture can carry production requirements. Where it cannot, we say so and propose what to keep — usually the design and the validated flows.",
      },
      {
        q: "Who owns the product?",
        a: "You do. The code, design files and infrastructure are yours on final payment, and we document how to run them without us.",
      },
    ],
    relatedProjects: ["obsidian-atlas", "sportivora"],
  },
  {
    slug: "database-and-information-systems",
    name: "Database and information systems",
    title: "Database and information systems development",
    metaTitle: "Database & Information Systems Development | Obsidian Labs",
    metaDescription:
      "Database design, information systems and data migration from Obsidian Labs Software — structured reference data, search, catalogues and reporting built on a sound data model.",
    intro:
      "The data model decides what the software can do later. We design information systems that hold structured, cited, searchable content — and migrate the data you already have into them.",
    intent: [
      "database development",
      "information systems development",
      "database design South Africa",
      "data migration and reporting",
    ],
    sections: [
      {
        heading: "Structure before screens",
        paragraphs: [
          "A catalogue, encyclopedia or reference platform is only as good as its model: how entities relate, which facts are attributed, how a record is versioned, and what a citation points at. Get that wrong and every new feature becomes a workaround.",
          "We model the domain first, with the relationships and constraints written down, then build the interfaces on top of it.",
        ],
      },
      {
        heading: "Content that can be searched, cited and trusted",
        paragraphs: [
          "Reference platforms need search that understands entities rather than substrings, records that carry sources and review dates, and pages that render on the server so they can be indexed.",
          "We build the ingestion path as carefully as the display path: where the data comes from, how it is validated, how duplicates are merged and how a correction propagates.",
        ],
        bullets: [
          "Relational and document data modelling",
          "Reference and catalogue systems with attribution",
          "Full-text and faceted search",
          "Data migration, cleansing and de-duplication",
          "Import pipelines and validation rules",
          "Reporting views and scheduled exports",
          "Backups, retention and access control",
        ],
      },
      {
        heading: "Reporting the business can act on",
        paragraphs: [
          "A dashboard is only useful if the numbers are defined once and agreed. We write the definition of each measure, build the query behind it, and show the date range and source alongside the figure.",
          "Where data quality is poor, we say so and fix the source rather than dressing up the chart.",
        ],
      },
    ],
    deliverables: [
      "Domain model and entity relationships",
      "Schema, constraints and migration plan",
      "Search and retrieval design",
      "Import and validation pipeline",
      "Reporting definitions and dashboards",
      "Documentation and operational runbook",
    ],
    faqs: [
      {
        q: "Can you work with data in spreadsheets?",
        a: "Yes. Spreadsheet exports are one of the most common starting points; we profile the data, agree the canonical model, then migrate with a validation report so you can see exactly what changed.",
      },
      {
        q: "Which databases do you use?",
        a: "PostgreSQL, SQLite and managed serverless databases depending on the workload. The choice is stated with its trade-offs in the proposal rather than assumed.",
      },
      {
        q: "Can the data be used by other systems?",
        a: "Yes. Where integration is needed we expose a documented API or a scheduled export, with authentication and rate limits appropriate to the data.",
      },
    ],
    relatedProjects: ["scriptura-atlas", "econaxis"],
  },
  {
    slug: "business-technology-solutions",
    name: "Business technology solutions",
    title: "Business technology solutions",
    metaTitle: "Business Technology Solutions South Africa | Obsidian Labs Software",
    metaDescription:
      "Business technology consulting and integration from Obsidian Labs Software — replacing manual processes, connecting the tools a team already uses, and making systems work together.",
    intro:
      "The connective work between systems: automating the manual steps, integrating the tools a team already pays for, and removing the places where information is copied by hand.",
    intent: [
      "business technology solutions",
      "business automation South Africa",
      "system integration",
      "digital transformation small business",
    ],
    sections: [
      {
        heading: "Find the work that should not be work",
        paragraphs: [
          "Most operational friction is visible in the same way: the same information is typed into two systems, a report is rebuilt every Monday, a customer waits for someone to notice an email.",
          "We map the process, quantify the time it costs, and fix the steps that can be fixed — sometimes with software, sometimes with a better-integrated existing tool, and sometimes by deleting the step entirely.",
        ],
      },
      {
        heading: "Integrations that hold",
        paragraphs: [
          "Payments, messaging, accounting, booking, courier and CRM systems all expose APIs, and the integration is where reliability is decided. We handle retries, idempotency, failure alerts and a record of what was sent where.",
          "Nothing is silently dropped. If an integration fails, someone is told.",
        ],
        bullets: [
          "Process mapping and automation",
          "API integrations between existing tools",
          "Payment, messaging and accounting connections",
          "WhatsApp Business and email workflows",
          "Single sign-on and access management",
          "Data synchronisation and reconciliation",
          "Technology review and procurement advice",
        ],
      },
      {
        heading: "Advice that includes the word no",
        paragraphs: [
          "Not every problem needs a new platform. Part of the work is telling clients when a subscription, a setting change or a process adjustment will do the job better and cheaper than a build.",
          "When a build is right, the scope states what it replaces, what it connects to and what happens to the old system.",
        ],
      },
    ],
    deliverables: [
      "Process and systems review",
      "Automation and integration plan",
      "Implementation with monitoring",
      "Failure alerts and reconciliation reports",
      "Documentation for the team",
      "Review and iteration after go-live",
    ],
    faqs: [
      {
        q: "We already have software — can you connect it?",
        a: "Usually. We check whether each system exposes an API or an export, then propose the cheapest reliable path. Where a vendor blocks integration, we say so early.",
      },
      {
        q: "Is automation safe for customer-facing processes?",
        a: "It can be, with the right guards: retries, duplicate prevention, a visible audit trail and a human fallback for the cases that need judgement.",
      },
      {
        q: "Do you provide support after implementation?",
        a: "Yes. Care plans cover monitoring, alerts, fixes and a monthly allowance of changes, with a defined response time for anything that stops working.",
      },
    ],
    relatedProjects: ["obsidian-atlas", "sportivora"],
  },
];

export const servicePageBySlug = (slug: string) => SERVICE_PAGES.find((page) => page.slug === slug);
