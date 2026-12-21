import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  FileText,
  RotateCcw,
  ShieldCheck,
  Truck,
  type LucideIcon,
} from "lucide-react";
import { PolicyContactCard } from "@/components/policies/PolicyContactCard";
import { POLICIES, type PolicySlug } from "@/lib/policies";

export const metadata: Metadata = {
  title: "Policies · Sirunalli",
  description:
    "Shipping, returns and refunds, privacy and terms of service for shopping with Sirunalli.",
};

const POLICY_ICONS: Record<PolicySlug, LucideIcon> = {
  shipping: Truck,
  refunds: RotateCcw,
  privacy: ShieldCheck,
  terms: FileText,
};

export default function PoliciesIndexPage() {
  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-6">
        <h1 className="font-serif text-2xl font-semibold text-foreground sm:text-3xl">
          Policies
        </h1>
        <p className="mt-2 max-w-2xl text-base leading-relaxed text-muted">
          Everything you need to know about ordering, delivery, returns and how
          we look after your information — written in plain English. Choose a
          policy to read it in full.
        </p>
      </div>

      <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {POLICIES.map((policy) => {
          const Icon = POLICY_ICONS[policy.slug];
          return (
            <li key={policy.slug} className="flex">
              <Link
                href={`/policies/${policy.slug}`}
                className="group flex w-full flex-col rounded-xl border border-border bg-white p-5 transition-colors hover:border-accent/50 sm:p-6"
              >
                <div className="flex items-center justify-between gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-border bg-background text-accent">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <ArrowRight
                    className="h-4 w-4 text-muted transition-transform group-hover:translate-x-0.5 group-hover:text-accent"
                    aria-hidden="true"
                  />
                </div>

                <h2 className="mt-4 font-serif text-xl font-semibold text-foreground transition-colors group-hover:text-accent">
                  {policy.title}
                </h2>
                <p className="mt-2 flex-1 text-sm leading-relaxed text-muted">
                  {policy.summary}
                </p>
                <p className="mt-4 text-xs text-muted">
                  Last updated {policy.lastUpdated}
                </p>
              </Link>
            </li>
          );
        })}
      </ul>

      <div className="mt-6">
        <PolicyContactCard
          heading="Still have a question?"
          description="Message the owner directly and we'll get back to you, usually within a day."
        />
      </div>
    </div>
  );
}
