"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, Send, Star } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/Button";

interface FeedbackOrderItem {
  product_name: string;
  quantity: number;
}

interface FeedbackOrder {
  id: string;
  created_at: string;
  total: number;
  order_items?: FeedbackOrderItem[];
}

interface SubmittedFeedback {
  rating: number;
  message: string;
}

const ORDER_DATE_FORMATTER = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "Asia/Kolkata",
});

const RATING_VALUES = [1, 2, 3, 4, 5];

const RATING_HINTS: Record<number, string> = {
  1: "Not great",
  2: "Could be better",
  3: "It was okay",
  4: "Really good",
  5: "Loved it",
};

function formatOrderLabel(order: FeedbackOrder): string {
  const date = ORDER_DATE_FORMATTER.format(new Date(order.created_at));
  const itemCount = (order.order_items ?? []).reduce(
    (sum, item) => sum + Number(item.quantity || 0),
    0
  );
  const items =
    itemCount > 0
      ? ` · ${itemCount} ${itemCount === 1 ? "item" : "items"}`
      : "";
  return `#${order.id.slice(0, 8).toUpperCase()} · ${date}${items}`;
}

function RatingStars({
  rating,
  size = "h-6 w-6",
}: {
  rating: number;
  size?: string;
}) {
  return (
    <span
      className="inline-flex items-center gap-0.5"
      role="img"
      aria-label={`${rating} out of 5 stars`}
    >
      {RATING_VALUES.map((value) => (
        <Star
          key={value}
          className={`${size} ${
            value <= rating ? "fill-accent text-accent" : "text-border"
          }`}
          aria-hidden="true"
        />
      ))}
    </span>
  );
}

export function FeedbackForm() {
  const router = useRouter();

  const [checkingUser, setCheckingUser] = useState(true);
  const [orders, setOrders] = useState<FeedbackOrder[]>([]);
  const [rating, setRating] = useState(0);
  const [hoverRating, setHoverRating] = useState(0);
  const [message, setMessage] = useState("");
  const [orderId, setOrderId] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [ratingError, setRatingError] = useState("");
  const [messageError, setMessageError] = useState("");
  const [submitted, setSubmitted] = useState<SubmittedFeedback | null>(null);

  useEffect(() => {
    let active = true;

    const load = async () => {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!active) return;

      if (!user) {
        router.replace("/login");
        return;
      }

      const { data } = await supabase
        .from("orders")
        .select("id, created_at, total, order_items(product_name, quantity)")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(20);

      if (!active) return;

      setOrders((data as FeedbackOrder[] | null) ?? []);
      setCheckingUser(false);
    };

    load();

    return () => {
      active = false;
    };
  }, [router]);

  const resetForm = () => {
    setRating(0);
    setHoverRating(0);
    setMessage("");
    setOrderId("");
    setError("");
    setRatingError("");
    setMessageError("");
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    setRatingError("");
    setMessageError("");

    const trimmedMessage = message.trim();

    if (rating < 1 || rating > 5) {
      setRatingError("Please choose a star rating.");
      return;
    }

    if (trimmedMessage.length < 5) {
      setMessageError("Please write a little more (at least 5 characters).");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rating,
          message: trimmedMessage,
          orderId: orderId || null,
        }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
      };

      if (res.status === 401) {
        router.replace("/login");
        return;
      }

      if (!res.ok) {
        setError(
          typeof data.error === "string" && data.error
            ? data.error
            : "Unable to send feedback. Please try again."
        );
        return;
      }

      setSubmitted({ rating, message: trimmedMessage });
      resetForm();
    } catch {
      setError(
        "Network error while sending your feedback. Please check your connection and try again."
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (submitted) {
    return (
      <section
        aria-labelledby="feedback-thanks-heading"
        className="bg-white border border-border rounded-xl p-5 sm:p-8 text-center"
      >
        <span className="mx-auto h-12 w-12 rounded-full bg-success/10 text-success flex items-center justify-center">
          <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
        </span>

        <h2
          id="feedback-thanks-heading"
          className="mt-4 font-serif text-xl sm:text-2xl font-semibold text-foreground"
        >
          Thank you for your feedback
        </h2>
        <p className="mt-1.5 text-sm leading-relaxed text-muted">
          It means a lot to our small kitchen. We read every note and use it to
          make the next batch better.
        </p>

        <div className="mt-5 rounded-xl border border-border bg-background px-4 py-4 text-left">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-muted">
              Your rating
            </span>
            <RatingStars rating={submitted.rating} size="h-4 w-4" />
          </div>
          <p className="mt-2.5 text-base leading-relaxed text-foreground whitespace-pre-line break-words">
            {submitted.message}
          </p>
        </div>

        <div className="mt-6 flex flex-col sm:flex-row gap-3">
          <Link
            href="/products"
            className="flex-1 inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl text-base font-medium border border-border bg-white text-foreground hover:bg-background transition-colors"
          >
            Back to products
          </Link>
          <Button
            type="button"
            className="flex-1"
            onClick={() => setSubmitted(null)}
          >
            Send more feedback
          </Button>
        </div>
      </section>
    );
  }

  if (checkingUser) {
    return (
      <div className="bg-white border border-border rounded-xl p-5 sm:p-6 animate-pulse space-y-5">
        <div className="h-6 w-40 bg-border/60 rounded" />
        <div className="h-10 w-56 bg-border/40 rounded-xl" />
        <div className="h-32 w-full bg-border/40 rounded-xl" />
        <div className="h-11 w-full bg-border/40 rounded-xl" />
      </div>
    );
  }

  const activeRating = hoverRating || rating;

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="bg-white border border-border rounded-xl p-5 sm:p-6 space-y-6"
    >
      {error && (
        <div
          role="alert"
          className="rounded-xl border border-error/30 bg-error/10 px-4 py-3 text-sm text-error"
        >
          {error}
        </div>
      )}

      <div>
        <h2 className="font-serif text-xl font-semibold text-foreground">
          How was everything?
        </h2>
        <p className="mt-1 text-sm leading-relaxed text-muted">
          A star rating and a few words are all we need.
        </p>
      </div>

      <div>
        <span
          id="feedback-rating-label"
          className="block text-sm font-medium text-foreground mb-1.5"
        >
          Your rating
        </span>
        <div
          role="group"
          aria-labelledby="feedback-rating-label"
          className="flex items-center gap-1"
          onMouseLeave={() => setHoverRating(0)}
        >
          {RATING_VALUES.map((value) => {
            const filled = value <= activeRating;
            return (
              <button
                key={value}
                type="button"
                onClick={() => {
                  setRating(value);
                  setRatingError("");
                }}
                onMouseEnter={() => setHoverRating(value)}
                onFocus={() => setHoverRating(value)}
                onBlur={() => setHoverRating(0)}
                aria-label={`Rate ${value} ${value === 1 ? "star" : "stars"}`}
                aria-pressed={rating === value}
                className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl transition-colors hover:bg-background"
              >
                <Star
                  className={`h-7 w-7 transition-colors ${
                    filled ? "fill-accent text-accent" : "text-border"
                  }`}
                  aria-hidden="true"
                />
              </button>
            );
          })}
        </div>
        <p
          className={`mt-1 text-sm ${
            ratingError ? "text-error" : "text-muted"
          }`}
          role={ratingError ? "alert" : undefined}
        >
          {ratingError
            ? ratingError
            : activeRating > 0
              ? RATING_HINTS[activeRating]
              : "Tap a star to rate."}
        </p>
      </div>

      <div>
        <label
          htmlFor="feedback-message"
          className="block text-sm font-medium text-foreground mb-1.5"
        >
          Your message
        </label>
        <textarea
          id="feedback-message"
          value={message}
          onChange={(event) => {
            setMessage(event.target.value);
            if (messageError) setMessageError("");
            if (error) setError("");
          }}
          maxLength={1000}
          rows={5}
          required
          aria-invalid={Boolean(messageError)}
          aria-describedby={
            messageError ? "feedback-message-error" : "feedback-message-hint"
          }
          placeholder="What did you love? What could we do better?"
          className={`w-full rounded-xl bg-white border px-3.5 py-2.5 text-base text-foreground placeholder:text-muted/70 focus:outline-none resize-y ${
            messageError
              ? "border-error focus:ring-2 focus:ring-error/20"
              : "border-border focus:border-accent focus:ring-2 focus:ring-accent/20"
          }`}
        />
        <div className="mt-1 flex items-start justify-between gap-3">
          <p
            id="feedback-message-hint"
            className={`text-xs leading-relaxed ${
              messageError ? "text-error" : "text-muted"
            }`}
          >
            {messageError ||
              "Share what stood out — taste, packing, delivery, anything."}
          </p>
          <span className="shrink-0 text-xs text-muted tabular-nums">
            {message.length}/1000
          </span>
        </div>
        {messageError && (
          <p id="feedback-message-error" role="alert" className="sr-only">
            {messageError}
          </p>
        )}
      </div>

      <div>
        <label
          htmlFor="feedback-order"
          className="block text-sm font-medium text-foreground mb-1.5"
        >
          Which order is this about?{" "}
          <span className="font-normal text-muted">(optional)</span>
        </label>
        <select
          id="feedback-order"
          value={orderId}
          onChange={(event) => setOrderId(event.target.value)}
          className="w-full min-h-[44px] rounded-xl bg-white border border-border px-3.5 text-base text-foreground focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
        >
          <option value="">General feedback / not about a specific order</option>
          {orders.map((order) => (
            <option key={order.id} value={order.id}>
              {formatOrderLabel(order)}
            </option>
          ))}
        </select>
      </div>

      <div className="pt-1 space-y-3">
        <Button type="submit" fullWidth loading={submitting}>
          {!submitting && (
            <Send className="h-4 w-4 shrink-0" aria-hidden="true" />
          )}
          <span>Send feedback</span>
        </Button>
        <p className="text-xs leading-relaxed text-muted text-center">
          Your feedback goes only to the Sirunalli kitchen team.
        </p>
      </div>
    </form>
  );
}
