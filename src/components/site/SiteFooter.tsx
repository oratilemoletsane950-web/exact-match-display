import { Link } from "@tanstack/react-router";

import { Logo } from "@/components/site/Logo";
import { GoldRule } from "@/components/site/primitives";
import { track } from "@/lib/analytics";
import { PROJECTS } from "@/lib/projects";
import { SERVICE_PAGES } from "@/lib/service-pages";
import { legalLinks, MAILTO, NAV, SITE } from "@/lib/site";

export function SiteFooter() {
  const year = new Date().getFullYear();

  return (
    <footer className="surface-dark grain relative">
      <div className="shell pt-20 pb-10">
        <div className="grid gap-12 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <Link to="/" aria-label="Obsidian Labs Software — home" className="inline-block">
              <Logo tone="light" />
            </Link>
            <p className="mt-7 max-w-[34ch] text-sm leading-relaxed text-muted-foreground">
              {SITE.brand} — a software engineering and digital product studio in {SITE.city},
              building websites, web applications, SaaS platforms and business systems for companies
              across South Africa and internationally.
            </p>
            <a
              href={MAILTO}
              className="link-underline hover:link-underline-hover mt-7 inline-block text-sm text-[#c9ab77]"
            >
              {SITE.email}
            </a>
            {SITE.phoneDisplay && (
              <a
                href={SITE.phoneHref}
                className="link-underline hover:link-underline-hover mt-2 block text-sm text-[#c9ab77]"
              >
                {SITE.phoneDisplay}
              </a>
            )}
            <p className="label-mono mt-4 text-muted-foreground">
              {SITE.city}, {SITE.region}, {SITE.country}
            </p>
            <Link
              to="/book"
              onClick={() => track("start_project_click", { source: "footer" })}
              className="label-mono mt-5 inline-flex border border-[#c9ab77]/60 px-4 py-3 text-[#c9ab77] transition-colors hover:border-[#c9ab77] hover:bg-[#c9ab77] hover:text-[#0b0b0c]"
            >
              Book a consultation
            </Link>
          </div>

          <nav aria-label="Services" className="lg:col-span-3">
            <p className="label-mono text-[#c9ab77]">Services</p>
            <ul className="mt-5 space-y-3">
              {SERVICE_PAGES.map((service) => (
                <li key={service.slug}>
                  <Link
                    to="/services/$slug"
                    params={{ slug: service.slug }}
                    className="text-sm text-muted-foreground transition-colors hover:text-foreground"
                  >
                    {service.name}
                  </Link>
                </li>
              ))}
              <li>
                <Link
                  to="/industries"
                  className="text-sm text-muted-foreground transition-colors hover:text-foreground"
                >
                  Industries
                </Link>
              </li>
            </ul>
          </nav>

          <nav aria-label="Selected projects" className="lg:col-span-3">
            <p className="label-mono text-[#c9ab77]">Selected projects</p>
            <ul className="mt-5 space-y-3">
              {PROJECTS.map((project) => (
                <li key={project.slug}>
                  <a
                    href={project.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() =>
                      track("project_website_click", {
                        project: project.slug,
                        source: "footer",
                      })
                    }
                    className="text-sm text-muted-foreground transition-colors hover:text-foreground"
                  >
                    {project.name}
                  </a>
                </li>
              ))}
              <li>
                <Link
                  to="/projects"
                  className="text-sm text-[#c9ab77] transition-colors hover:text-foreground"
                >
                  All projects →
                </Link>
              </li>
            </ul>
          </nav>

          <nav aria-label="Company" className="lg:col-span-2">
            <p className="label-mono text-[#c9ab77]">Company</p>
            <ul className="mt-5 space-y-3">
              {NAV.map((item) => (
                <li key={item.href}>
                  <Link
                    to={item.href}
                    className="text-sm text-muted-foreground transition-colors hover:text-foreground"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
              {legalLinks.map((item) => (
                <li key={item.href}>
                  <Link
                    to={item.href}
                    className="text-sm text-muted-foreground transition-colors hover:text-foreground"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>

        <GoldRule className="mt-16 opacity-60" />

        <div className="mt-8 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <p className="label-mono text-muted-foreground">
            © {year} {SITE.legalName}. All rights reserved.
          </p>
          <p className="label-mono text-muted-foreground">
            {SITE.brand} · {SITE.city} · {SITE.countryCode}
          </p>
        </div>
        <p className="mt-6 max-w-4xl text-xs leading-relaxed text-muted-foreground">
          Selected projects link to working products designed and developed by {SITE.brand}. The
          portfolio under /portfolio presents original concept templates: the businesses, brand
          names, imagery and content shown inside those templates are illustrative and do not
          represent real clients. Consultations are one hour, by video call, Monday to Friday
          between 12:00 and 16:00 SAST.
        </p>
      </div>
    </footer>
  );
}
