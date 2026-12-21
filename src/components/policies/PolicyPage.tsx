import Link from "next/link";
import { ArrowLeft, ArrowRight, Clock } from "lucide-react";
import { POLICIES, type Policy } from "@/lib/policies";
import { PolicyContactCard } from "./PolicyContactCard";

interface PolicyPageProps {
  policy: Policy;
}

export function PolicyPage({ policy }: PolicyPageProps) {
  const otherPolicies = POLICIES.filter((item) => item.slug !== policy.slug);

  return (
    <div className="mx-auto max-w-3xl">
      <article className="rounded-xl border border-border bg-white p-5 sm:p-8">
        <header className="border-b border-border pb-5">
          <Link
            href="/policies"
            className="min-h-[44px] -ml-1 inline-flex items-center gap-1.5 rounded-lg px-1 text-sm font-medium text-muted transition-colors hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>All policies</span>
          </Link>

          <h1 className="mt-2 font-serif text-2xl font-semibold text-foreground sm:text-3xl">
            {policy.title}
          </h1>

          <p className="mt-2 inline-flex items-center gap-1.5 text-xs text-muted">
            <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Last updated: {policy.lastUpdated}</span>
          </p>

          <p className="mt-4 border-l-2 border-accent pl-3.5 text-base leading-relaxed text-foreground sm:text-lg">
            {policy.summary}
          </p>
        </header>

        <div className="mt-6 space-y-7">
          {policy.sections.map((section, sectionIndex) => {
            const headingId = `${policy.slug}-section-${sectionIndex}`;
            return (
              <section key={section.heading} aria-labelledby={headingId}>
                <h2
                  id={headingId}
                  className="font-serif text-xl font-semibold text-foreground"
                >
                  {section.heading}
                </h2>

                {section.paragraphs?.map((paragraph, paragraphIndex) => (
                  <p
                    key={paragraphIndex}
                    className="mt-2.5 text-base leading-relaxed text-muted"
                  >
                    {paragraph}
                  </p>
                ))}

                {section.bullets && section.bullets.length > 0 && (
                  <ul className="mt-3 space-y-2">
                    {section.bullets.map((bullet, bulletIndex) => (
                      <li
                        key={bulletIndex}
                        className="flex items-start gap-2.5 text-base leading-relaxed text-muted"
                      >
                        <span
                          aria-hidden="true"
                          className="mt-[10px] h-1.5 w-1.5 shrink-0 rounded-full bg-accent"
                        />
                        <span className="min-w-0">{bullet}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            );
          })}
        </div>

        <div className="mt-8">
          <PolicyContactCard />
        </div>
      </article>

      <section aria-labelledby="other-policies-heading" className="mt-6">
        <div className="flex items-center justify-between gap-2">
          <h2
            id="other-policies-heading"
            className="font-serif text-xl font-semibold text-foreground"
          >
            Other policies
          </h2>
          <Link
            href="/policies"
            className="min-h-[44px] inline-flex items-center gap-1 rounded-xl px-1 text-sm font-medium text-accent transition-colors hover:text-accent-hover hover:underline"
          >
            <span>All policies</span>
            <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
          </Link>
        </div>

        <ul className="mt-2 grid grid-cols-1 gap-3 sm:grid-cols-3">
          {otherPolicies.map((item) => (
            <li key={item.slug} className="flex">
              <Link
                href={`/policies/${item.slug}`}
                className="group flex min-h-[44px] w-full items-center justify-between gap-2 rounded-xl border border-border bg-white px-4 py-3 text-sm font-medium text-foreground transition-colors hover:border-accent/50 hover:text-accent"
              >
                <span className="min-w-0">{item.title}</span>
                <ArrowRight
                  className="h-4 w-4 shrink-0 text-muted transition-transform group-hover:translate-x-0.5 group-hover:text-accent"
                  aria-hidden="true"
                />
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
