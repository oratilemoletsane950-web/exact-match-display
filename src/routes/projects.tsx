import { Link, createFileRoute } from "@tanstack/react-router";

import { PageHero } from "@/components/site/PageHero";
import { ProjectShowcase } from "@/components/site/ProjectShowcase";
import { SiteFooter } from "@/components/site/SiteFooter";
import { SiteHeader } from "@/components/site/SiteHeader";
import { Reveal, ScrollProgress, Section } from "@/components/site/primitives";
import { track } from "@/lib/analytics";
import { PROJECTS } from "@/lib/projects";
import { absoluteUrl, SITE } from "@/lib/site";

const TITLE = "Our Work — Software Products We Built | Obsidian Labs Software";
const DESCRIPTION =
  "Selected projects designed and built by Obsidian Labs Software: Scriptura Atlas, Sportivora, Obsidian Atlas, Econaxis and Software Development Society — research platforms, sports reference, product discovery, financial education and developer learning.";

export const Route = createFileRoute("/projects")({
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      {
        name: "keywords",
        content: PROJECTS.map((project) => `${project.name} ${project.category}`).join(", "),
      },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:url", content: absoluteUrl("/projects") },
      { property: "og:type", content: "website" },
      { property: "og:image", content: absoluteUrl("/images/og.jpg") },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: TITLE },
      { name: "twitter:description", content: DESCRIPTION },
    ],
    links: [{ rel: "canonical", href: absoluteUrl("/projects") }],
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@graph": [
            {
              "@type": "CollectionPage",
              "@id": `${absoluteUrl("/projects")}#page`,
              url: absoluteUrl("/projects"),
              name: TITLE,
              description: DESCRIPTION,
              isPartOf: { "@type": "WebSite", name: SITE.name, url: SITE.url },
              hasPart: PROJECTS.map((project) => ({
                "@type": "WebSite",
                name: project.name,
                url: project.url,
                description: project.description,
              })),
            },
            {
              "@type": "BreadcrumbList",
              itemListElement: [
                { "@type": "ListItem", position: 1, name: "Home", item: SITE.url },
                {
                  "@type": "ListItem",
                  position: 2,
                  name: "Projects",
                  item: absoluteUrl("/projects"),
                },
              ],
            },
          ],
        }),
      },
    ],
  }),
  component: ProjectsPage,
});

function ProjectsPage() {
  return (
    <>
      <ScrollProgress />
      <SiteHeader />
      <main id="main-content">
        <PageHero
          eyebrow="Our work"
          breadcrumb={[{ label: "Home", href: "/" }, { label: "Projects" }]}
          title={
            <>
              Products, not
              <br />
              promises.
            </>
          }
          lead="Five independent platforms designed, engineered and shipped by Obsidian Labs Software. Each one is public and working — visit it, use it, and judge the studio by what is there."
          meta={[
            { label: "Projects", value: "05 shipped products" },
            { label: "Disciplines", value: "Research · Data · Product · Web" },
            { label: "Studio", value: `${SITE.city}, ${SITE.countryCode}` },
            { label: "Engagement", value: "Available for new work" },
          ]}
        />

        <ProjectShowcase id="projects" />

        <Section index="05" label="Capability detail" tone="stone">
          <Reveal>
            <h2 className="display-lg max-w-[22ch]">What each project proves.</h2>
            <p className="mt-6 max-w-[58ch] text-sm leading-relaxed text-muted-foreground">
              The capability behind a project is the part a screenshot cannot show: the data model,
              the search, the access rules and the editorial system that keeps the content honest.
            </p>
          </Reveal>

          <div className="mt-12 divide-y divide-[color:var(--rule)] border-y border-[color:var(--rule)]">
            {PROJECTS.map((project) => (
              <Reveal
                key={project.slug}
                as="article"
                className="grid gap-6 py-9 md:grid-cols-12"
              >
                <div className="md:col-span-4">
                  <p className="label-mono text-[color:var(--gold-text)]">{project.category}</p>
                  <h3 className="mt-3 font-serif text-3xl">{project.name}</h3>
                  <p className="mt-2 font-serif text-base italic text-muted-foreground">
                    {project.tagline}
                  </p>
                  <ul className="mt-4 flex flex-wrap gap-x-3 gap-y-1">
                    {project.disciplines.map((discipline) => (
                      <li key={discipline} className="label-mono text-[0.5625rem] text-muted-foreground">
                        {discipline}
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="md:col-span-8">
                  <p className="max-w-[64ch] text-sm leading-relaxed text-muted-foreground">
                    {project.description}
                  </p>
                  <ul className="mt-5 grid gap-x-8 gap-y-2 sm:grid-cols-2">
                    {project.capabilities.map((capability) => (
                      <li key={capability} className="flex gap-3 text-sm leading-snug">
                        <span aria-hidden className="mt-1.5 h-1 w-1 shrink-0 bg-[color:var(--gold)]" />
                        {capability}
                      </li>
                    ))}
                  </ul>
                  <a
                    href={project.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() =>
                      track("project_website_click", {
                        project: project.slug,
                        source: "projects_page",
                      })
                    }
                    className="label-mono link-underline hover:link-underline-hover mt-6 inline-block text-[color:var(--gold-text)]"
                  >
                    Visit {project.name} ↗
                  </a>
                </div>
              </Reveal>
            ))}
          </div>
        </Section>

        <section className="surface-dark grain">
          <div className="shell flex flex-col items-start justify-between gap-8 py-20 md:flex-row md:items-end md:py-28">
            <Reveal>
              <p className="eyebrow">Next</p>
              <h2 className="display-lg mt-6 max-w-[18ch] text-[#f6f2e9]">
                Your product could be the sixth.
              </h2>
            </Reveal>
            <Reveal delay={90} className="flex flex-col items-start gap-5">
              <Link
                to="/book"
                onClick={() => track("start_project_click", { source: "projects_page" })}
                className="lux-btn"
              >
                Start a Project
              </Link>
              <Link
                to="/services"
                className="label-mono link-underline hover:link-underline-hover text-[#f6f2e9]/70"
              >
                What we build →
              </Link>
            </Reveal>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
