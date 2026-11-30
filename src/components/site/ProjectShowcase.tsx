import { useEffect, useRef } from "react";

import { Reveal, Section } from "@/components/site/primitives";
import { track } from "@/lib/analytics";
import { PROJECTS, type Project } from "@/lib/projects";

const INTRO =
  "From research platforms and financial intelligence systems to educational communities and product discovery engines, we design and develop digital experiences that turn complex ideas into functional, accessible and scalable products.";

export function ProjectShowcase({ id = "projects" }: { id?: string }) {
  const sectionRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const node = sectionRef.current;
    if (!node || typeof window.IntersectionObserver === "undefined") return;

    const seen = new Set<string>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const slug = (entry.target as HTMLElement).dataset["project"];
          if (!slug || seen.has(slug)) continue;
          seen.add(slug);
          track("project_showcase_view", { project: slug });
        }
      },
      { threshold: 0.35 },
    );

    for (const card of node.querySelectorAll("[data-project]")) observer.observe(card);
    return () => observer.disconnect();
  }, []);

  return (
    <Section id={id} index="04" label="Selected projects" tone="dark">
      <div ref={sectionRef}>
        <Reveal>
          <h2 className="display-lg max-w-[20ch] text-[#f6f2e9]">Selected projects.</h2>
          <p className="body-lead mt-7 max-w-[62ch] text-[#f6f2e9]/75">{INTRO}</p>
          <p className="mt-5 max-w-[62ch] text-sm leading-relaxed text-[#f6f2e9]/60">
            Each one is an independent product designed, engineered and shipped by Obsidian Labs
            Software — evidence of how we handle research systems, reference data, search, access
            control and the interface problems that come with them.
          </p>
        </Reveal>

        <div className="mt-14 grid gap-8 md:grid-cols-2 lg:grid-cols-6">
          {PROJECTS.map((project, index) => (
            <Reveal
              key={project.slug}
              delay={index * 70}
              className={
                index === 0 || index === 1 ? "lg:col-span-3" : "md:col-span-2 lg:col-span-2"
              }
            >
              <ProjectCard project={project} index={index} />
            </Reveal>
          ))}
        </div>

        <Reveal className="mt-16 border-t border-white/15 pt-10">
          <div className="flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <p className="label-mono text-[#c9ab77]">Have an idea worth building?</p>
              <h3 className="display-md mt-4 max-w-[24ch] text-[#f6f2e9]">
                Let&rsquo;s turn your idea into a working digital product.
              </h3>
            </div>
            <a
              href="/contact"
              onClick={() => track("start_project_click", { source: "project_showcase" })}
              className="lux-btn shrink-0"
            >
              Start a Project
            </a>
          </div>
        </Reveal>
      </div>
    </Section>
  );
}

function ProjectCard({ project, index }: { project: Project; index: number }) {
  return (
    <a
      href={project.url}
      target="_blank"
      rel="noopener noreferrer"
      data-project={project.slug}
      aria-label={`${project.name} — ${project.tagline} Visit the live website (opens in a new tab)`}
      onClick={() =>
        track("project_website_click", {
          project: project.slug,
          project_name: project.name,
          destination: project.url,
        })
      }
      className="group flex h-full flex-col border border-white/12 bg-[#101113] transition-colors duration-500 hover:border-[#c9ab77]/60 focus-visible:border-[#c9ab77]"
    >
      <div className="relative overflow-hidden border-b border-white/10">
        {project.image ? (
          <img
            src={project.image}
            alt={project.imageAlt}
            width={1440}
            height={900}
            loading="lazy"
            decoding="async"
            className="aspect-[16/10] w-full object-cover object-top transition-transform duration-[900ms] ease-out group-hover:scale-[1.025]"
          />
        ) : (
          <MembersOnlyCover project={project} />
        )}
        <span className="label-mono absolute top-4 left-4 bg-[#0b0b0c]/80 px-3 py-2 text-[#f6f2e9] backdrop-blur-sm">
          {project.status}
        </span>
      </div>

      <div className="flex flex-1 flex-col p-6 lg:p-7">
        <div className="flex items-baseline justify-between gap-4">
          <span
            className="label-mono text-[0.625rem]"
            style={{ color: project.accent }}
          >
            {project.category}
          </span>
          <span className="label-mono text-white/35">{String(index + 1).padStart(2, "0")}</span>
        </div>

        <h3 className="mt-4 font-serif text-2xl text-[#f6f2e9] transition-colors duration-300 group-hover:text-[#e2c99a] lg:text-3xl">
          {project.name}
        </h3>
        <p className="mt-2 font-serif text-base italic text-[#c9ab77]">{project.tagline}</p>
        <p className="mt-4 text-sm leading-relaxed text-[#f6f2e9]/65">{project.description}</p>

        <ul className="mt-5 flex flex-wrap gap-x-4 gap-y-2">
          {project.capabilities.slice(0, 4).map((capability) => (
            <li key={capability} className="flex items-baseline gap-2 text-xs text-[#f6f2e9]/60">
              <span aria-hidden className="h-1 w-1 shrink-0 translate-y-[-1px] bg-[#c9ab77]/70" />
              {capability}
            </li>
          ))}
          {project.capabilities.length > 4 && (
            <li className="text-xs text-[#f6f2e9]/45">
              +{project.capabilities.length - 4} more capabilities
            </li>
          )}
        </ul>

        <span className="label-mono mt-6 flex items-center gap-2 border-t border-white/10 pt-5 text-[#c9ab77]">
          Visit website
          <span aria-hidden className="transition-transform duration-300 group-hover:translate-x-1">
            ↗
          </span>
        </span>
      </div>
    </a>
  );
}

/**
 * Representative cover for a project whose site is not publicly readable.
 * Drawn in the site's own design language rather than borrowed stock imagery.
 */
function MembersOnlyCover({ project }: { project: Project }) {
  const initials = project.name
    .split(" ")
    .map((word) => word[0])
    .join("");

  return (
    <div className="relative flex aspect-[16/10] w-full items-center justify-center overflow-hidden bg-[#0b0b0c]">
      <div
        aria-hidden
        className="absolute inset-0 opacity-[0.16]"
        style={{
          backgroundImage:
            "repeating-linear-gradient(135deg, rgba(201,171,119,0.5) 0 1px, transparent 1px 14px)",
        }}
      />
      <div
        aria-hidden
        className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_40%,rgba(201,171,119,0.22),transparent_65%)]"
      />
      <div className="relative flex flex-col items-center gap-4 px-6 text-center">
        <span className="font-serif text-6xl leading-none text-[#c9ab77]">{initials}</span>
        <span className="label-mono text-[0.6rem] text-[#f6f2e9]/55">
          Private deployment · members only
        </span>
      </div>
    </div>
  );
}
