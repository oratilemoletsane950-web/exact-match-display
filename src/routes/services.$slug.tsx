import { Link, createFileRoute, notFound } from "@tanstack/react-router";

import { PageHero } from "@/components/site/PageHero";
import { SiteFooter } from "@/components/site/SiteFooter";
import { SiteHeader } from "@/components/site/SiteHeader";
import { GoldRule, Reveal, ScrollProgress, Section } from "@/components/site/primitives";
import { track } from "@/lib/analytics";
import { absoluteUrl, MAILTO, SITE } from "@/lib/site";
import { SERVICE_PAGES, servicePageBySlug } from "@/lib/service-pages";
import { projectBySlug } from "@/lib/projects";

export const Route = createFileRoute("/services/$slug")({
  loader: ({ params }) => {
    const page = servicePageBySlug(params.slug);
    if (!page) throw notFound();
    return { page };
  },
  head: ({ params, loaderData }) => {
    const page = loaderData?.page ?? servicePageBySlug(params.slug);
    if (!page) return {};
    const url = absoluteUrl(`/services/${page.slug}`);

    return {
      meta: [
        { title: page.metaTitle },
        { name: "description", content: page.metaDescription },
        { name: "keywords", content: page.intent.join(", ") },
        { property: "og:type", content: "article" },
        { property: "og:title", content: page.metaTitle },
        { property: "og:description", content: page.metaDescription },
        { property: "og:url", content: url },
        { property: "og:image", content: absoluteUrl("/images/og.jpg") },
        { name: "twitter:card", content: "summary_large_image" },
        { name: "twitter:title", content: page.metaTitle },
        { name: "twitter:description", content: page.metaDescription },
      ],
      links: [{ rel: "canonical", href: url }],
      scripts: [
        {
          type: "application/ld+json",
          children: JSON.stringify({
            "@context": "https://schema.org",
            "@graph": [
              {
                "@type": "Service",
                name: page.title,
                serviceType: page.name,
                description: page.metaDescription,
                url,
                provider: {
                  "@type": "Organization",
                  name: SITE.name,
                  url: SITE.url,
                  email: SITE.email,
                  address: {
                    "@type": "PostalAddress",
                    addressLocality: SITE.city,
                    addressRegion: SITE.region,
                    addressCountry: SITE.countryCode,
                  },
                },
                areaServed: [
                  { "@type": "Country", name: "South Africa" },
                  { "@type": "City", name: SITE.city },
                ],
              },
              {
                "@type": "BreadcrumbList",
                itemListElement: [
                  { "@type": "ListItem", position: 1, name: "Home", item: SITE.url },
                  {
                    "@type": "ListItem",
                    position: 2,
                    name: "Services",
                    item: absoluteUrl("/services"),
                  },
                  { "@type": "ListItem", position: 3, name: page.name, item: url },
                ],
              },
              {
                "@type": "FAQPage",
                mainEntity: page.faqs.map((faq) => ({
                  "@type": "Question",
                  name: faq.q,
                  acceptedAnswer: { "@type": "Answer", text: faq.a },
                })),
              },
            ],
          }),
        },
      ],
    };
  },
  component: ServiceDetailPage,
});

function ServiceDetailPage() {
  const { page } = Route.useLoaderData();
  const currentIndex = SERVICE_PAGES.findIndex((entry) => entry.slug === page.slug);
  const next = SERVICE_PAGES[(currentIndex + 1) % SERVICE_PAGES.length] ?? SERVICE_PAGES[0];
  const projects = page.relatedProjects
    .map((slug) => projectBySlug(slug))
    .filter((project): project is NonNullable<typeof project> => Boolean(project));

  return (
    <>
      <ScrollProgress />
      <SiteHeader />
      <main id="main-content">
        <PageHero
          eyebrow="Service"
          breadcrumb={[
            { label: "Home", href: "/" },
            { label: "Services", href: "/services" },
            { label: page.name },
          ]}
          title={page.title}
          lead={page.intro}
          meta={[
            { label: "Studio", value: `${SITE.city}, ${SITE.countryCode}` },
            { label: "Delivery", value: "Fixed scope, staged review" },
            { label: "Engagement", value: "Remote across South Africa" },
            { label: "Next step", value: "Book a consultation" },
          ]}
        />

        {page.sections.map((section, index) => (
          <Section
            key={section.heading}
            index={String(index + 1).padStart(2, "0")}
            label={section.heading}
            tone={index % 2 === 1 ? "stone" : "light"}
          >
            <div className="grid gap-10 lg:grid-cols-12">
              <Reveal className="lg:col-span-7">
                {section.paragraphs.map((paragraph) => (
                  <p
                    key={paragraph}
                    className="mt-5 max-w-[62ch] text-sm leading-relaxed text-muted-foreground first:mt-0"
                  >
                    {paragraph}
                  </p>
                ))}
              </Reveal>
              {section.bullets && (
                <Reveal delay={90} className="lg:col-span-5">
                  <ul className="grid gap-2.5 border-l border-[color:var(--rule)] pl-6">
                    {section.bullets.map((item) => (
                      <li key={item} className="flex gap-3 text-sm leading-snug">
                        <span aria-hidden className="mt-1.5 h-1 w-1 shrink-0 bg-[color:var(--gold)]" />
                        {item}
                      </li>
                    ))}
                  </ul>
                </Reveal>
              )}
            </div>
          </Section>
        ))}

        <Section index="04" label="Deliverables" tone="stone">
          <div className="grid gap-10 lg:grid-cols-12">
            <Reveal className="lg:col-span-5">
              <h2 className="display-md max-w-[18ch]">What a build includes.</h2>
              <p className="mt-5 max-w-[42ch] text-sm leading-relaxed text-muted-foreground">
                Every engagement is scoped in writing before design begins, with milestones and a
                launch date you approve.
              </p>
              <a
                href="/book"
                onClick={() => track("start_project_click", { source: `service_${page.slug}` })}
                className="lux-btn mt-8"
              >
                Book a consultation
              </a>
            </Reveal>
            <Reveal delay={90} className="lg:col-span-7">
              <ol className="divide-y divide-[color:var(--rule)] border-y border-[color:var(--rule)]">
                {page.deliverables.map((item, index) => (
                  <li key={item} className="flex gap-5 py-4 text-sm">
                    <span className="label-mono text-[color:var(--gold-text)]">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    {item}
                  </li>
                ))}
              </ol>
            </Reveal>
          </div>
        </Section>

        {projects.length > 0 && (
          <Section index="05" label="Evidence">
            <Reveal>
              <h2 className="display-md max-w-[22ch]">Built with this discipline.</h2>
              <p className="mt-5 max-w-[58ch] text-sm leading-relaxed text-muted-foreground">
                Our own products show how the work holds up outside a proposal.
              </p>
            </Reveal>
            <div className="mt-10 grid gap-6 sm:grid-cols-2">
              {projects.map((project) => (
                <a
                  key={project.slug}
                  href={project.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() =>
                    track("project_website_click", {
                      project: project.slug,
                      source: `service_${page.slug}`,
                    })
                  }
                  className="group border border-[color:var(--rule)] p-6 transition-colors hover:border-[color:var(--gold)]"
                >
                  <p className="label-mono text-[color:var(--gold-text)]">{project.category}</p>
                  <h3 className="mt-3 font-serif text-2xl transition-colors group-hover:text-[color:var(--gold-text)]">
                    {project.name}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                    {project.description}
                  </p>
                  <span className="label-mono mt-5 inline-block text-[color:var(--gold-text)]">
                    Visit website ↗
                  </span>
                </a>
              ))}
            </div>
          </Section>
        )}

        <Section index="06" label="Questions" tone="stone">
          <div className="grid gap-12 lg:grid-cols-12">
            <Reveal className="lg:col-span-4">
              <h2 className="display-lg max-w-[16ch]">Before you brief us.</h2>
            </Reveal>
            <Reveal delay={90} className="lg:col-span-8">
              <div className="divide-y divide-[color:var(--rule)] border-y border-[color:var(--rule)]">
                {page.faqs.map((faq) => (
                  <details key={faq.q} className="group py-5">
                    <summary className="flex cursor-pointer items-start justify-between gap-6 [&::-webkit-details-marker]:hidden">
                      <h3 className="font-serif text-xl leading-snug md:text-2xl">{faq.q}</h3>
                      <span
                        aria-hidden
                        className="mt-1 shrink-0 text-lg text-[color:var(--gold-text)] transition-transform duration-300 group-open:rotate-45"
                      >
                        +
                      </span>
                    </summary>
                    <p className="mt-4 max-w-[68ch] text-sm leading-relaxed text-muted-foreground">
                      {faq.a}
                    </p>
                  </details>
                ))}
              </div>
            </Reveal>
          </div>
        </Section>

        <section className="surface-dark grain">
          <div className="shell flex flex-col items-start justify-between gap-8 py-20 md:flex-row md:items-end md:py-28">
            <Reveal>
              <p className="eyebrow">Next step</p>
              <h2 className="display-lg mt-6 max-w-[20ch] text-[#f6f2e9]">
                Bring the problem. We will bring the plan.
              </h2>
              <GoldRule className="mt-8 opacity-60" />
            </Reveal>
            <Reveal delay={90} className="flex flex-col items-start gap-5">
              <Link to="/book" className="lux-btn">
                Book a consultation
              </Link>
              <a
                href={MAILTO}
                className="label-mono link-underline hover:link-underline-hover text-[#f6f2e9]/70"
              >
                Or email {SITE.email}
              </a>
            </Reveal>
          </div>
          <div className="shell flex flex-wrap gap-6 border-t border-white/10 py-6">
            {next && (
              <Link
                to="/services/$slug"
                params={{ slug: next.slug }}
                className="label-mono link-underline hover:link-underline-hover text-[#c9ab77]"
              >
                Next service — {next.name} →
              </Link>
            )}
            <Link
              to="/services"
              className="label-mono link-underline hover:link-underline-hover text-[#f6f2e9]/60"
            >
              All services
            </Link>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
