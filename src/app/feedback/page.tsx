import type { Metadata } from "next";
import Link from "next/link";
import { User as UserIcon } from "lucide-react";
import { FeedbackForm } from "@/components/feedback/FeedbackForm";
import { Footer } from "@/components/layout/Footer";

export const metadata: Metadata = {
  title: "Share feedback · Sirunalli",
  description:
    "Tell us how your Sirunalli order went. Your notes help our small home kitchen keep improving every batch.",
};

export default function FeedbackPage() {
  return (
    <div className="min-h-screen flex flex-col bg-artisanal">
      <header className="sticky top-0 z-30 bg-background border-b border-border shadow-[0_1px_0_rgba(31,31,31,0.04)]">
        <div className="mx-auto max-w-2xl px-3 sm:px-4 py-3 flex items-center justify-between gap-2 sm:gap-4">
          <Link
            href="/products"
            className="font-serif text-2xl font-semibold text-foreground tracking-tight shrink-0"
          >
            Sirunalli
          </Link>

          <Link
            href="/profile"
            className="min-h-[44px] inline-flex items-center gap-1.5 px-1.5 sm:px-2 text-sm font-medium text-muted hover:text-foreground transition-colors whitespace-nowrap"
          >
            <UserIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Back to profile</span>
          </Link>
        </div>
      </header>

      <main className="flex-1 mx-auto w-full max-w-2xl px-3 sm:px-4 py-5 sm:py-8">
        <div className="mb-6">
          <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-foreground">
            Share feedback
          </h1>
          <p className="mt-1 text-sm leading-relaxed text-muted">
            Tell us how your order went. Every note is read by the people who
            cook, pack and ship your food.
          </p>
        </div>

        <FeedbackForm />
      </main>

      <Footer />
    </div>
  );
}
