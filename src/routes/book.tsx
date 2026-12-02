import { createFileRoute } from "@tanstack/react-router";

import { BookingWidget } from "@/components/site/BookingWidget";
import { PageHero } from "@/components/site/PageHero";
import { SiteFooter } from "@/components/site/SiteFooter";
import { SiteHeader } from "@/components/site/SiteHeader";
import { Reveal, ScrollProgress, Section } from "@/components/site/primitives";
import { absoluteUrl, MAILTO, SITE } from "@/lib/site";

const TITLE = "Book a Consultation | Obsidian Labs Software";
const DESCRIPTION =
  "Book a one-hour video consultation with Obsidian Labs Software — Monday to Friday, 12:00 to 16:00 SAST. Choose an open slot, tell us about the project, and the studio confirms the time by email.";

export const Route = createFileRoute("/book")({
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      {
        name: "keywords",
        content: [
          "book software consultation South Africa",
          "software developer consultation Bloemfontein",
          "book a video consultation software studio",
          "book a call Obsidian Labs Software",
        ].join(", "),
      },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:url", content: absoluteUrl("/book") },
      { property: "og:type", content: "website" },
      { property: "og:image", content: absoluteUrl("/images/og.jpg") },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: TITLE },
      { name: "twitter:description", content: DESCRIPTION },
    ],
    links: [{ rel: "canonical", href: absoluteUrl("/book") }],
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@graph": [
            {
              "@type": "ContactPage",
              url: absoluteUrl("/book"),
              name: TITLE,
              description: DESCRIPTION,
              isPartOf: { "@type": "WebSite", name: SITE.name, url: SITE.url },
            },
            {
              "@type": "BreadcrumbList",
              itemListElement: [
                { "@type": "ListItem", position: 1, name: "Home", item: SITE.url },
                {
                  "@type": "ListItem",
                  position: 2,
                  name: "Book a consultation",
                  item: absoluteUrl("/book"),
                },
              ],
            },
          ],
        }),
      },
    ],
  }),
  component: BookPage,
});

const STEPS = [
  {
    step: "01",
    title: "Pick a slot",
    body: "Consultations run for one hour, by video call, Monday to Friday between 12:00 and 16:00 South African time. Open slots are shown in ivory; taken slots are grey.",
  },
  {
    step: "02",
    title: "Tell us about the project",
    body: "Your name, work email, company and role, the kind of work this is, your budget and timing, and a few sentences about what the software has to do. The more context you give, the more useful the hour is.",
  },
  {
    step: "03",
    title: "Get it confirmed",
    body: "Your details go straight to the studio inbox and we confirm the time by email within one business day. For a video call we send the link before the appointment.",
  },
];

function BookPage() {
  return (
    <>
      <ScrollProgress />
      <SiteHeader />
      <main id="main-content">
        <PageHero
          eyebrow="Book a consultation"
          breadcrumb={[{ label: "Home", href: "/" }, { label: "Book a call" }]}
          title={
            <>
              One hour.
              <br />
              Face to face, by video.
            </>
          }
          lead="A working conversation about the business, what the software has to do and what a realistic first release looks like. No obligation, no sales script — the same person who would build it takes the call."
          meta={[
            { label: "Days", value: "Monday to Friday" },
            { label: "Hours", value: "12:00 – 16:00 SAST" },
            { label: "Length", value: "60 minutes" },
            { label: "Format", value: "Video call" },
          ]}
        />

        <Section index="01" label="Calendar">
          <BookingWidget />
        </Section>

        <Section index="02" label="How it works" tone="stone">
          <Reveal>
            <h2 className="display-lg max-w-[20ch]">Three steps, then a conversation.</h2>
          </Reveal>
          <div className="mt-12 grid gap-8 md:grid-cols-3">
            {STEPS.map((item, index) => (
              <Reveal
                key={item.step}
                delay={index * 80}
                className="border-t border-[color:var(--rule-strong)] pt-6"
              >
                <span className="eyebrow">{item.step}</span>
                <h3 className="mt-4 font-serif text-2xl">{item.title}</h3>
                <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{item.body}</p>
              </Reveal>
            ))}
          </div>

          <Reveal className="mt-14 grid gap-6 border-t border-[color:var(--rule)] pt-8 sm:grid-cols-2">
            <div>
              <p className="label-mono text-muted-foreground">Prefer email?</p>
              <a
                href={MAILTO}
                className="link-underline hover:link-underline-hover mt-2 inline-block text-sm text-[color:var(--gold-text)]"
              >
                {SITE.email}
              </a>
            </div>
            <div>
              <p className="label-mono text-muted-foreground">What happens next</p>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                After the call you receive a short written summary, and a fixed-scope proposal if the
                project is a fit.
              </p>
            </div>
          </Reveal>
        </Section>
      </main>
      <SiteFooter />
    </>
  );
}
