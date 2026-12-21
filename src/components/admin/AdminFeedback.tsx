"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Archive,
  Check,
  Inbox,
  Loader2,
  RefreshCw,
  RotateCcw,
  Star,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import type { Feedback, FeedbackStatus } from "@/types/database";

type FilterValue = "all" | FeedbackStatus;

const FILTERS: { value: FilterValue; label: string }[] = [
  { value: "all", label: "All" },
  { value: "new", label: "New" },
  { value: "read", label: "Read" },
  { value: "archived", label: "Archived" },
];

const RATING_VALUES = [1, 2, 3, 4, 5];

const STATUS_STYLES: Record<string, string> = {
  new: "bg-accent/10 text-accent border-accent/30",
  read: "bg-background text-foreground border-border",
  archived: "bg-border/40 text-muted border-border",
};

const STATUS_LABELS: Record<string, string> = {
  new: "New",
  read: "Read",
  archived: "Archived",
};

const DATE_FORMATTER = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
  timeZone: "Asia/Kolkata",
});

function StarRow({ rating }: { rating: number }) {
  return (
    <span
      className="inline-flex items-center gap-0.5"
      role="img"
      aria-label={`${rating} out of 5 stars`}
    >
      {RATING_VALUES.map((value) => (
        <Star
          key={value}
          className={`h-4 w-4 ${
            value <= rating ? "fill-accent text-accent" : "text-border"
          }`}
          aria-hidden="true"
        />
      ))}
    </span>
  );
}

function actionButtonClass(extra = ""): string {
  return `min-h-[44px] px-3 inline-flex items-center gap-1.5 rounded-xl border border-border bg-white text-sm font-medium text-foreground transition-colors hover:bg-background disabled:opacity-40 disabled:cursor-not-allowed ${extra}`;
}

export function AdminFeedback() {
  const [feedback, setFeedback] = useState<Feedback[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionError, setActionError] = useState("");
  const [filter, setFilter] = useState<FilterValue>("all");
  const [pendingId, setPendingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/admin/feedback", { cache: "no-store" });
      const data = (await res.json().catch(() => ({}))) as {
        feedback?: Feedback[];
        error?: string;
      };

      if (!res.ok) {
        setError(
          data.error ||
            (res.status === 401 || res.status === 403
              ? "Admin access required. Please log in with an authorized account."
              : "Unable to load feedback.")
        );
        return;
      }

      setFeedback(data.feedback ?? []);
    } catch {
      setError("Network error while loading feedback.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const counts = useMemo(() => {
    const result: Record<FilterValue, number> = {
      all: feedback.length,
      new: 0,
      read: 0,
      archived: 0,
    };

    for (const item of feedback) {
      if (item.status === "new" || item.status === "read" || item.status === "archived") {
        result[item.status] += 1;
      }
    }

    return result;
  }, [feedback]);

  const averageRating = useMemo(() => {
    if (feedback.length === 0) return null;
    const sum = feedback.reduce((total, item) => total + Number(item.rating || 0), 0);
    return sum / feedback.length;
  }, [feedback]);

  const filtered = useMemo(
    () =>
      filter === "all"
        ? feedback
        : feedback.filter((item) => item.status === filter),
    [feedback, filter]
  );

  const updateStatus = async (id: string, status: FeedbackStatus) => {
    setPendingId(id);
    setActionError("");
    try {
      const res = await fetch(`/api/admin/feedback/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        feedback?: Feedback;
        error?: string;
      };

      if (!res.ok) {
        setActionError(data.error || "Unable to update feedback.");
        return;
      }

      const updated = data.feedback;
      setFeedback((prev) =>
        prev.map((item) =>
          item.id === id ? { ...item, ...(updated ?? { status }) } : item
        )
      );
    } catch {
      setActionError("Network error while updating feedback.");
    } finally {
      setPendingId(null);
    }
  };

  const deleteFeedback = async (item: Feedback) => {
    const confirmed = window.confirm(
      `Delete feedback from ${item.name}? This cannot be undone.`
    );
    if (!confirmed) return;

    setPendingId(item.id);
    setActionError("");
    try {
      const res = await fetch(`/api/admin/feedback/${item.id}`, {
        method: "DELETE",
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
      };

      if (!res.ok) {
        setActionError(data.error || "Unable to delete feedback.");
        return;
      }

      setFeedback((prev) => prev.filter((row) => row.id !== item.id));
    } catch {
      setActionError("Network error while deleting feedback.");
    } finally {
      setPendingId(null);
    }
  };

  const summary =
    averageRating === null
      ? "No responses yet."
      : `${feedback.length} ${
          feedback.length === 1 ? "response" : "responses"
        } · ${averageRating.toFixed(1)} average rating · ${counts.new} new`;

  return (
    <section aria-labelledby="admin-feedback-heading" className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="min-w-0">
          <h2
            id="admin-feedback-heading"
            className="font-serif text-xl font-semibold text-foreground"
          >
            Customer feedback
          </h2>
          <p className="mt-1 text-sm text-muted">{summary}</p>
        </div>

        <Button
          type="button"
          variant="outline"
          onClick={load}
          loading={loading}
          className="shrink-0 self-start sm:self-auto"
        >
          {!loading && (
            <RefreshCw className="h-4 w-4 shrink-0" aria-hidden="true" />
          )}
          <span>Refresh</span>
        </Button>
      </div>

      <div
        role="group"
        aria-label="Filter feedback by status"
        className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1"
      >
        {FILTERS.map((option) => {
          const active = filter === option.value;
          return (
            <button
              key={option.value}
              type="button"
              onClick={() => setFilter(option.value)}
              aria-pressed={active}
              className={`shrink-0 min-h-[44px] px-4 rounded-xl text-sm font-medium border transition-colors ${
                active
                  ? "bg-accent text-white border-accent"
                  : "bg-white text-foreground border-border hover:bg-background"
              }`}
            >
              {option.label} ({counts[option.value]})
            </button>
          );
        })}
      </div>

      {actionError && (
        <div
          role="alert"
          className="rounded-xl border border-error/30 bg-error/10 px-4 py-3 text-sm text-error"
        >
          {actionError}
        </div>
      )}

      {loading ? (
        <div className="space-y-3">
          {[0, 1].map((index) => (
            <div
              key={index}
              className="bg-white border border-border rounded-xl p-4 sm:p-5 animate-pulse space-y-3"
            >
              <div className="h-4 w-32 bg-border/60 rounded" />
              <div className="h-4 w-52 bg-border/40 rounded" />
              <div className="h-16 w-full bg-border/40 rounded-xl" />
              <div className="h-9 w-64 max-w-full bg-border/40 rounded-xl" />
            </div>
          ))}
        </div>
      ) : error ? (
        <div
          role="alert"
          className="bg-white border border-error/30 rounded-xl p-5 sm:p-6 text-sm text-error"
        >
          <p>{error}</p>
          <Button
            type="button"
            variant="outline"
            onClick={load}
            className="mt-3"
          >
            Retry
          </Button>
        </div>
      ) : feedback.length === 0 ? (
        <div className="bg-white border border-border rounded-xl p-8 text-center">
          <Inbox
            className="mx-auto h-8 w-8 text-muted"
            aria-hidden="true"
          />
          <p className="mt-2 font-serif text-lg font-semibold text-foreground">
            No feedback yet
          </p>
          <p className="mt-1 text-sm text-muted">
            When customers share a rating or a note, it will appear here.
          </p>
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white border border-border rounded-xl p-8 text-center">
          <p className="font-serif text-lg font-semibold text-foreground">
            No {filter === "all" ? "" : `${filter} `}feedback
          </p>
          <p className="mt-1 text-sm text-muted">
            Nothing matches this filter right now.
          </p>
          <Button
            type="button"
            variant="outline"
            onClick={() => setFilter("all")}
            className="mt-3"
          >
            Show all feedback
          </Button>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((item) => {
            const pending = pendingId === item.id;
            return (
              <article
                key={item.id}
                className="bg-white border border-border rounded-xl p-4 sm:p-5 space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <StarRow rating={item.rating} />
                      <span
                        className={`inline-flex items-center rounded-lg border px-2 py-0.5 text-xs font-medium ${
                          STATUS_STYLES[item.status] ?? STATUS_STYLES.read
                        }`}
                      >
                        {STATUS_LABELS[item.status] ?? item.status}
                      </span>
                    </div>
                    <p className="mt-1.5 text-sm font-medium text-foreground break-words">
                      {item.name}
                      {item.email && (
                        <span className="font-normal text-muted">
                          {" "}
                          · {item.email}
                        </span>
                      )}
                    </p>
                    <p className="text-xs text-muted">
                      {DATE_FORMATTER.format(new Date(item.created_at))}
                      {item.order_id && (
                        <>
                          {" "}
                          · Order{" "}
                          <span className="font-medium text-foreground">
                            #{item.order_id.slice(0, 8).toUpperCase()}
                          </span>
                        </>
                      )}
                    </p>
                  </div>

                  {pending && (
                    <span className="inline-flex items-center gap-1.5 text-xs text-muted">
                      <Loader2
                        className="h-3.5 w-3.5 animate-spin"
                        aria-hidden="true"
                      />
                      <span>Saving…</span>
                    </span>
                  )}
                </div>

                <p className="text-base leading-relaxed text-foreground whitespace-pre-line break-words">
                  {item.message}
                </p>

                {item.admin_note && (
                  <div className="rounded-xl border border-border bg-background px-3 py-2.5">
                    <p className="text-xs font-semibold uppercase tracking-wider text-muted">
                      Admin note
                    </p>
                    <p className="mt-1 text-sm leading-relaxed text-foreground whitespace-pre-line break-words">
                      {item.admin_note}
                    </p>
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2 border-t border-border pt-3">
                  {item.status === "new" && (
                    <button
                      type="button"
                      disabled={pending}
                      onClick={() => updateStatus(item.id, "read")}
                      className={actionButtonClass()}
                    >
                      <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>Mark as read</span>
                    </button>
                  )}

                  {item.status !== "archived" && (
                    <button
                      type="button"
                      disabled={pending}
                      onClick={() => updateStatus(item.id, "archived")}
                      className={actionButtonClass()}
                    >
                      <Archive
                        className="h-4 w-4 shrink-0"
                        aria-hidden="true"
                      />
                      <span>Archive</span>
                    </button>
                  )}

                  {item.status === "archived" && (
                    <button
                      type="button"
                      disabled={pending}
                      onClick={() => updateStatus(item.id, "new")}
                      className={actionButtonClass()}
                    >
                      <RotateCcw
                        className="h-4 w-4 shrink-0"
                        aria-hidden="true"
                      />
                      <span>Restore</span>
                    </button>
                  )}

                  <button
                    type="button"
                    disabled={pending}
                    onClick={() => deleteFeedback(item)}
                    className={actionButtonClass("text-muted hover:text-error")}
                  >
                    <Trash2
                      className="h-4 w-4 shrink-0"
                      aria-hidden="true"
                    />
                    <span>Delete</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
