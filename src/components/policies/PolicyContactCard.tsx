import { Mail, MessageCircle, Phone } from "lucide-react";
import { POLICY_CONTACT } from "@/lib/policies";

interface PolicyContactCardProps {
  heading?: string;
  description?: string;
}

const CONTACT_LINK_CLASSES =
  "min-h-[44px] inline-flex items-center gap-2 rounded-xl border border-border bg-white px-3.5 text-sm font-medium text-foreground transition-colors hover:border-accent/50 hover:text-accent";

export function PolicyContactCard({
  heading = "Questions about this policy?",
  description = "Reach the owner directly — we usually reply within a day.",
}: PolicyContactCardProps) {
  return (
    <aside
      aria-labelledby="policy-contact-heading"
      className="rounded-xl border border-border bg-background p-4 sm:p-5"
    >
      <h2
        id="policy-contact-heading"
        className="font-serif text-lg font-semibold text-foreground"
      >
        {heading}
      </h2>
      <p className="mt-1 text-sm leading-relaxed text-muted">{description}</p>

      <ul className="mt-3 flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:gap-3">
        <li className="flex">
          <a
            href={`mailto:${POLICY_CONTACT.email}`}
            className={`${CONTACT_LINK_CLASSES} w-full sm:w-auto`}
          >
            <Mail className="h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
            <span className="break-all">{POLICY_CONTACT.email}</span>
          </a>
        </li>
        <li className="flex">
          <a
            href={POLICY_CONTACT.phoneHref}
            className={`${CONTACT_LINK_CLASSES} w-full sm:w-auto`}
          >
            <Phone className="h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
            <span>{POLICY_CONTACT.phoneDisplay}</span>
          </a>
        </li>
        <li className="flex">
          <a
            href={POLICY_CONTACT.whatsappHref}
            target="_blank"
            rel="noopener noreferrer"
            className={`${CONTACT_LINK_CLASSES} w-full sm:w-auto`}
          >
            <MessageCircle
              className="h-4 w-4 shrink-0 text-accent"
              aria-hidden="true"
            />
            <span>
              WhatsApp<span className="sr-only"> (opens in a new tab)</span>
            </span>
          </a>
        </li>
      </ul>

      <p className="mt-2.5 text-xs text-muted">{POLICY_CONTACT.hours}</p>
    </aside>
  );
}
