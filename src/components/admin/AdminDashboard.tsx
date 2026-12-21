"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  BarChart3,
  ChevronRight,
  Clock,
  History,
  IndianRupee,
  MessageSquareText,
  Minus,
  Package,
  PackageCheck,
  Receipt,
  RefreshCw,
  ShoppingBag,
  Star,
  Store,
  Users,
  Wallet,
  XCircle,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { formatPrice } from "@/lib/utils/format";
import type { AdminAuditEntry } from "@/types/database";
import {
  IST_TIME_ZONE,
  LOW_STOCK_THRESHOLD,
  parseDateValue,
  type AdminStats,
  type CustomerStats,
  type FeedbackStats,
  type LowStockProduct,
  type MonthlyRevenuePoint,
  type OrderStats,
  type RecentFeedbackEntry,
  type RecentOrder,
  type RevenueStats,
  type TopProduct,
} from "@/lib/admin/stats";

interface AdminDashboardProps {
  onNavigate?: (
    tab: "products" | "orders" | "categories" | "feedback" | "storefront"
  ) => void;
}

/* -------------------------------------------------------------------------- */
/* Response validation                                                         */
/* -------------------------------------------------------------------------- */

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function asNumber(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) ? value : 0;
}

function asNumberOrNull(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function asString(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

function asRecords(value: unknown): Record<string, unknown>[] {
  return Array.isArray(value) ? value.filter(isRecord) : [];
}

function asIsoString(value: unknown, fallback: string): string {
  const parsed = parseDateValue(value);
  return parsed ? parsed.toISOString() : fallback;
}

/**
 * Narrows an unknown `/api/admin/stats` payload into `AdminStats`. Returns null
 * when the core sections are missing so an error body never renders as an
 * empty dashboard.
 */
function parseAdminStats(payload: unknown): AdminStats | null {
  if (!isRecord(payload) || !isRecord(payload.stats)) return null;
  const raw = payload.stats;

  if (
    !isRecord(raw.revenue) ||
    !isRecord(raw.orders) ||
    !isRecord(raw.customers) ||
    !isRecord(raw.feedback)
  ) {
    return null;
  }
  if (
    !Array.isArray(raw.lowStock) ||
    !Array.isArray(raw.topProducts) ||
    !Array.isArray(raw.monthly) ||
    !Array.isArray(raw.recentOrders) ||
    !Array.isArray(raw.recentActivity)
  ) {
    return null;
  }

  const nowIso = new Date().toISOString();

  const revenue: RevenueStats = {
    allTime: asNumber(raw.revenue.allTime),
    thisMonth: asNumber(raw.revenue.thisMonth),
    lastMonth: asNumber(raw.revenue.lastMonth),
    monthChangePct: asNumberOrNull(raw.revenue.monthChangePct),
    today: asNumber(raw.revenue.today),
  };

  const orders: OrderStats = {
    total: asNumber(raw.orders.total),
    thisMonth: asNumber(raw.orders.thisMonth),
    pending: asNumber(raw.orders.pending),
    delivered: asNumber(raw.orders.delivered),
    cancelled: asNumber(raw.orders.cancelled),
    averageValue: asNumber(raw.orders.averageValue),
  };

  const customers: CustomerStats = {
    total: asNumber(raw.customers.total),
    newThisMonth: asNumber(raw.customers.newThisMonth),
  };

  const lowStock: LowStockProduct[] = asRecords(raw.lowStock).map((item) => ({
    id: asString(item.id),
    name: asString(item.name).trim() || "Unnamed product",
    stock: asNumber(item.stock),
    price: asNumber(item.price),
    image_url: asString(item.image_url),
  }));

  const topProducts: TopProduct[] = asRecords(raw.topProducts).map((item) => ({
    name: asString(item.name).trim() || "Unnamed product",
    units: asNumber(item.units),
    revenue: asNumber(item.revenue),
  }));

  const monthly: MonthlyRevenuePoint[] = asRecords(raw.monthly).map((point, index) => ({
    month: asString(point.month, `month-${index + 1}`),
    label: asString(point.label).trim() || asString(point.month, "—"),
    revenue: asNumber(point.revenue),
    orders: asNumber(point.orders),
  }));

  const recentOrders: RecentOrder[] = asRecords(raw.recentOrders).map((order) => ({
    id: asString(order.id),
    full_name: asString(order.full_name).trim() || "Guest",
    total: asNumber(order.total),
    status: asString(order.status).trim().toLowerCase() || "unknown",
    created_at: asString(order.created_at),
    payment_method: asString(order.payment_method).trim().toLowerCase(),
  }));

  const feedback: FeedbackStats = {
    total: asNumber(raw.feedback.total),
    newCount: asNumber(raw.feedback.newCount),
    averageRating: asNumberOrNull(raw.feedback.averageRating),
    recent: asRecords(raw.feedback.recent).map((item) => ({
      id: asString(item.id),
      name: asString(item.name).trim() || "Anonymous",
      rating: Math.min(5, Math.max(0, Math.round(asNumber(item.rating)))),
      message: asString(item.message).trim(),
      created_at: asString(item.created_at),
    })),
  };

  const recentActivity: AdminAuditEntry[] = asRecords(raw.recentActivity).map((entry) => ({
    id: asString(entry.id),
    admin_email: asString(entry.admin_email),
    action: asString(entry.action),
    entity: asString(entry.entity),
    entity_id: typeof entry.entity_id === "string" ? entry.entity_id : null,
    details: isRecord(entry.details) ? entry.details : null,
    created_at: asString(entry.created_at),
  }));

  return {
    generatedAt: asIsoString(raw.generatedAt, nowIso),
    revenue,
    orders,
    customers,
    lowStock,
    topProducts,
    monthly,
    recentOrders,
    feedback,
    recentActivity,
  };
}

function extractErrorMessage(payload: unknown): string | null {
  if (!isRecord(payload)) return null;
  const message = payload.error;
  return typeof message === "string" && message.trim() ? message.trim() : null;
}

/* -------------------------------------------------------------------------- */
/* Formatting helpers (all dates/times rendered in Asia/Kolkata)               */
/* -------------------------------------------------------------------------- */

const istDateFormatter = new Intl.DateTimeFormat("en-IN", {
  timeZone: IST_TIME_ZONE,
  day: "numeric",
  month: "short",
  year: "numeric",
});

const istShortDateFormatter = new Intl.DateTimeFormat("en-IN", {
  timeZone: IST_TIME_ZONE,
  day: "numeric",
  month: "short",
});

const istDateTimeFormatter = new Intl.DateTimeFormat("en-IN", {
  timeZone: IST_TIME_ZONE,
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
});

const istTimeFormatter = new Intl.DateTimeFormat("en-IN", {
  timeZone: IST_TIME_ZONE,
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
});

function formatISTDate(value: string, style: "full" | "short" | "datetime" = "short"): string {
  const date = parseDateValue(value);
  if (!date) return "—";
  if (style === "full") return istDateFormatter.format(date);
  if (style === "datetime") return istDateTimeFormatter.format(date);
  return istShortDateFormatter.format(date);
}

function formatISTTime(value: Date): string {
  if (Number.isNaN(value.getTime())) return "—";
  return istTimeFormatter.format(value);
}

function formatRelativeTime(value: string, nowMs: number): string {
  const date = parseDateValue(value);
  if (!date) return "—";

  const diffMs = nowMs - date.getTime();
  const isFuture = diffMs < 0;
  const totalSeconds = Math.floor(Math.abs(diffMs) / 1000);

  if (!isFuture && totalSeconds < 45) return "Just now";
  if (totalSeconds < 60) return isFuture ? "in under a minute" : "Just now";

  const minutes = Math.floor(totalSeconds / 60);
  if (minutes < 60) return isFuture ? `in ${minutes}m` : `${minutes}m ago`;

  const hours = Math.floor(minutes / 60);
  if (hours < 24) return isFuture ? `in ${hours}h` : `${hours}h ago`;

  const days = Math.floor(hours / 24);
  if (days < 7) return isFuture ? `in ${days}d` : `${days}d ago`;

  return formatISTDate(value, "short");
}

function formatCompactNumber(value: number): string {
  const rounded = value >= 99.95 ? Math.round(value) : Math.round(value * 10) / 10;
  return String(rounded);
}

/** Short rupee label for tight spaces, e.g. ₹850, ₹12.5k, ₹1.2L, ₹1.1Cr. */
function formatCompactPrice(amount: number): string {
  const value = Number.isFinite(amount) && amount > 0 ? amount : 0;
  if (value < 1_000) return `₹${Math.round(value)}`;

  const thousands = value / 1_000;
  if (thousands < 99.95) return `₹${formatCompactNumber(thousands)}k`;

  const lakhs = value / 100_000;
  if (lakhs < 99.95) return `₹${formatCompactNumber(lakhs)}L`;

  return `₹${formatCompactNumber(value / 10_000_000)}Cr`;
}

function formatCount(value: number): string {
  return Math.max(0, Math.round(value)).toLocaleString("en-IN");
}

/** Signed percentage with at most one decimal, e.g. +12.5%, -8%, 0%. */
function formatPct(pct: number): string {
  const rounded = Math.round(pct * 10) / 10;
  if (rounded === 0) return "0%";
  const abs = Math.abs(rounded);
  const body = Number.isInteger(abs) ? abs.toFixed(0) : abs.toFixed(1);
  return `${rounded > 0 ? "+" : "-"}${body}%`;
}

function humanizeAction(action: string): string {
  const cleaned = action.replace(/[_-]+/g, " ").replace(/\s+/g, " ").trim();
  if (!cleaned) return "Activity";
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
}

function humanizeEntity(entity: string): string {
  return entity.replace(/[_-]+/g, " ").replace(/\s+/g, " ").trim().toLowerCase() || "record";
}

/* -------------------------------------------------------------------------- */
/* Shared visual building blocks                                               */
/* -------------------------------------------------------------------------- */

function Panel({
  title,
  subtitle,
  icon: Icon,
  action,
  children,
  className = "",
}: {
  title: string;
  subtitle?: string;
  icon: LucideIcon;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={`flex min-w-0 flex-col rounded-xl border border-border bg-white ${className}`}
    >
      <div className="flex items-start justify-between gap-3 px-4 pb-3 pt-4 sm:px-5 sm:pt-5">
        <div className="flex min-w-0 items-start gap-2.5">
          <span className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-border bg-background text-accent">
            <Icon className="h-4 w-4" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h2 className="font-serif text-lg font-semibold leading-tight text-foreground">
              {title}
            </h2>
            {subtitle && (
              <p className="mt-0.5 text-xs leading-snug text-muted">{subtitle}</p>
            )}
          </div>
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </div>
      <div className="flex-1 px-4 pb-4 sm:px-5 sm:pb-5">{children}</div>
    </section>
  );
}

function EmptyState({
  icon: Icon,
  title,
  message,
}: {
  icon: LucideIcon;
  title?: string;
  message: string;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-border bg-background/60 px-4 py-8 text-center">
      <span className="mb-1 inline-flex h-10 w-10 items-center justify-center rounded-xl border border-border bg-white text-muted">
        <Icon className="h-5 w-5" aria-hidden="true" />
      </span>
      {title && <p className="text-sm font-medium text-foreground">{title}</p>}
      <p className="max-w-xs text-sm leading-relaxed text-muted">{message}</p>
    </div>
  );
}

function StarRating({
  rating,
  starClassName = "h-3.5 w-3.5",
  label,
}: {
  rating: number;
  starClassName?: string;
  label?: string;
}) {
  const filled = Math.min(5, Math.max(0, Math.round(rating)));
  return (
    <span
      className="inline-flex items-center gap-0.5"
      role="img"
      aria-label={label ?? `${filled} out of 5 stars`}
    >
      {[1, 2, 3, 4, 5].map((position) => (
        <Star
          key={position}
          aria-hidden="true"
          className={`${starClassName} ${
            position <= filled
              ? "fill-amber-400 text-amber-500"
              : "fill-transparent text-border"
          }`}
        />
      ))}
    </span>
  );
}

const ORDER_STATUS_STYLES: Record<string, string> = {
  placed: "border-amber-200 bg-amber-50 text-amber-800",
  packed: "border-sky-200 bg-sky-50 text-sky-800",
  shipped: "border-violet-200 bg-violet-50 text-violet-800",
  delivered: "border-success/20 bg-success/10 text-success",
  cancelled: "border-error/20 bg-error/10 text-error",
};

function OrderStatusBadge({ status }: { status: string }) {
  const normalized = status.trim().toLowerCase() || "unknown";
  const style =
    ORDER_STATUS_STYLES[normalized] ?? "border-border bg-background text-muted";
  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded-lg border px-2 py-0.5 text-xs font-medium capitalize leading-5 ${style}`}
    >
      {normalized}
    </span>
  );
}

type KpiTone = "accent" | "success" | "error" | "neutral";

const KPI_TONE_STYLES: Record<KpiTone, string> = {
  accent: "bg-accent/10 text-accent",
  success: "bg-success/10 text-success",
  error: "bg-error/10 text-error",
  neutral: "bg-background text-muted",
};

function KpiCard({
  label,
  value,
  valueTitle,
  hint,
  icon: Icon,
  tone = "accent",
}: {
  label: string;
  value: string;
  valueTitle?: string;
  hint: ReactNode;
  icon: LucideIcon;
  tone?: KpiTone;
}) {
  return (
    <div className="flex min-w-0 flex-col rounded-xl border border-border bg-white p-4 sm:p-5">
      <div className="flex items-start justify-between gap-2">
        <p className="text-xs font-medium leading-snug text-muted sm:text-sm">{label}</p>
        <span
          className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${KPI_TONE_STYLES[tone]}`}
        >
          <Icon className="h-4 w-4" aria-hidden="true" />
        </span>
      </div>
      <p
        className="mt-2 break-words font-serif text-xl font-semibold leading-tight tracking-tight text-foreground tabular-nums sm:text-2xl lg:text-[28px]"
        title={valueTitle ?? value}
      >
        {value}
      </p>
      <div className="mt-2 text-xs leading-snug text-muted">{hint}</div>
    </div>
  );
}

function MonthChangeHint({ pct }: { pct: number | null }) {
  if (pct === null) {
    return <span className="block">No revenue recorded last month</span>;
  }

  const rounded = Math.round(pct * 10) / 10;
  const pillBase =
    "inline-flex items-center gap-0.5 rounded-lg px-1.5 py-0.5 font-medium tabular-nums";

  if (rounded > 0) {
    return (
      <span className="flex flex-wrap items-center gap-x-1.5 gap-y-1">
        <span className={`${pillBase} bg-success/10 text-success`}>
          <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
          {formatPct(rounded)}
        </span>
        <span>vs last month</span>
      </span>
    );
  }

  if (rounded < 0) {
    return (
      <span className="flex flex-wrap items-center gap-x-1.5 gap-y-1">
        <span className={`${pillBase} bg-error/10 text-error`}>
          <ArrowDownRight className="h-3.5 w-3.5" aria-hidden="true" />
          {formatPct(rounded)}
        </span>
        <span>vs last month</span>
      </span>
    );
  }

  return (
    <span className="flex flex-wrap items-center gap-x-1.5 gap-y-1">
      <span className={`${pillBase} border border-border bg-background text-muted`}>
        <Minus className="h-3.5 w-3.5" aria-hidden="true" />
        {formatPct(rounded)}
      </span>
      <span>vs last month</span>
    </span>
  );
}

function ProductThumb({ src, alt }: { src: string; alt: string }) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-border bg-background text-muted">
        <Package className="h-5 w-5" aria-hidden="true" />
      </span>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={alt}
      loading="lazy"
      onError={() => setFailed(true)}
      className="h-11 w-11 shrink-0 rounded-lg border border-border bg-background object-cover"
    />
  );
}

function KpiGrid({ stats }: { stats: AdminStats }) {
  const { revenue, orders, customers } = stats;

  return (
    <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
      <KpiCard
        label="Revenue this month"
        value={formatPrice(revenue.thisMonth)}
        icon={IndianRupee}
        tone="accent"
        hint={
          <>
            <MonthChangeHint pct={revenue.monthChangePct} />
            <span className="mt-1 block">Today: {formatPrice(revenue.today)}</span>
          </>
        }
      />
      <KpiCard
        label="Orders this month"
        value={formatCount(orders.thisMonth)}
        icon={ShoppingBag}
        tone="accent"
        hint={
          <span>
            <span className="font-medium text-foreground">{formatCount(orders.total)}</span>{" "}
            all-time orders
          </span>
        }
      />
      <KpiCard
        label="Pending orders"
        value={formatCount(orders.pending)}
        icon={Clock}
        tone="accent"
        hint={<span>Placed, packed or shipped</span>}
      />
      <KpiCard
        label="Avg order value"
        value={formatPrice(orders.averageValue)}
        icon={Receipt}
        tone="neutral"
        hint={<span>Per non-cancelled order</span>}
      />
      <KpiCard
        label="All-time revenue"
        value={formatPrice(revenue.allTime)}
        icon={Wallet}
        tone="neutral"
        hint={<span>Excludes cancelled orders</span>}
      />
      <KpiCard
        label="Delivered"
        value={formatCount(orders.delivered)}
        icon={PackageCheck}
        tone="success"
        hint={<span>Completed orders</span>}
      />
      <KpiCard
        label="Cancelled"
        value={formatCount(orders.cancelled)}
        icon={XCircle}
        tone="error"
        hint={<span>Not counted in revenue</span>}
      />
      <KpiCard
        label="Customers"
        value={formatCount(customers.total)}
        icon={Users}
        tone="neutral"
        hint={
          <span>
            {customers.newThisMonth > 0 ? (
              <span className="font-medium text-accent">
                +{formatCount(customers.newThisMonth)} new
              </span>
            ) : (
              <span>0 new</span>
            )}{" "}
            this month
          </span>
        }
      />
    </div>
  );
}

function RevenueChartCard({ monthly }: { monthly: MonthlyRevenuePoint[] }) {
  const maxRevenue = monthly.reduce(
    (max, point) => Math.max(max, Math.max(0, point.revenue)),
    0
  );
  const periodRevenue = monthly.reduce((sum, point) => sum + Math.max(0, point.revenue), 0);
  const periodOrders = monthly.reduce((sum, point) => sum + Math.max(0, point.orders), 0);
  const firstLabel = monthly[0]?.label;
  const lastLabel = monthly[monthly.length - 1]?.label;

  return (
    <Panel
      title="Revenue trend"
      subtitle={
        monthly.length > 0
          ? `${firstLabel} – ${lastLabel} · excludes cancelled orders`
          : "No monthly data yet · excludes cancelled orders"
      }
      icon={BarChart3}
      action={
        monthly.length > 0 ? (
          <div className="text-right">
            <p className="text-[11px] font-medium uppercase tracking-wide text-muted">
              {monthly.length}-month total
            </p>
            <p className="mt-0.5 font-serif text-lg font-semibold leading-tight text-foreground tabular-nums sm:text-xl">
              {formatPrice(periodRevenue)}
            </p>
          </div>
        ) : undefined
      }
    >
      {monthly.length === 0 ? (
        <EmptyState
          icon={BarChart3}
          title="No revenue history"
          message="Monthly revenue will be charted here once orders start coming in."
        />
      ) : (
        <>
          <div
            aria-hidden="true"
            className="grid items-end gap-2 sm:gap-3"
            style={{ gridTemplateColumns: `repeat(${monthly.length}, minmax(0, 1fr))` }}
          >
            {monthly.map((point, index) => {
              const isCurrent = index === monthly.length - 1;
              const revenue = Math.max(0, point.revenue);
              const hasRevenue = revenue > 0;
              const heightPct = maxRevenue > 0 ? (revenue / maxRevenue) * 100 : 0;
              const shortLabel = point.label.trim().split(/\s+/)[0] || point.month;
              const description = `${point.label}: ${formatPrice(revenue)} revenue from ${formatCount(
                point.orders
              )} ${point.orders === 1 ? "order" : "orders"}`;

              return (
                <div key={`${point.month}-${index}`} className="flex min-w-0 flex-col items-center">
                  <div className="flex h-44 w-full flex-col items-center justify-end gap-1.5 sm:h-56">
                    <span
                      className={`max-w-full truncate text-[10px] font-medium leading-none tabular-nums sm:text-xs ${
                        hasRevenue
                          ? isCurrent
                            ? "text-accent"
                            : "text-foreground"
                          : "text-muted"
                      }`}
                    >
                      {formatCompactPrice(revenue)}
                    </span>
                    <div className="flex min-h-0 w-full flex-1 items-end justify-center">
                      <div
                        title={description}
                        className={`w-full max-w-[52px] rounded-t-lg transition-all duration-500 ease-out ${
                          hasRevenue
                            ? isCurrent
                              ? "bg-accent"
                              : "bg-accent/35"
                            : "bg-border"
                        }`}
                        style={{
                          height: hasRevenue ? `${Math.max(heightPct, 4)}%` : "4px",
                        }}
                      />
                    </div>
                  </div>
                  <span
                    className={`mt-2 text-[11px] leading-none sm:text-xs ${
                      isCurrent ? "font-semibold text-foreground" : "text-muted"
                    }`}
                  >
                    {shortLabel}
                  </span>
                </div>
              );
            })}
          </div>

          {periodRevenue === 0 && (
            <p className="mt-3 text-center text-xs text-muted">
              No revenue recorded in this period yet.
            </p>
          )}

          <table className="sr-only">
            <caption>
              Monthly revenue for the last {monthly.length} months in Indian Standard Time.
              Cancelled orders are excluded.
            </caption>
            <thead>
              <tr>
                <th scope="col">Month</th>
                <th scope="col">Revenue</th>
                <th scope="col">Orders</th>
              </tr>
            </thead>
            <tbody>
              {monthly.map((point, index) => (
                <tr key={`${point.month}-summary-${index}`}>
                  <th scope="row">{point.label}</th>
                  <td>{formatPrice(Math.max(0, point.revenue))}</td>
                  <td>{formatCount(Math.max(0, point.orders))}</td>
                </tr>
              ))}
              <tr>
                <th scope="row">Total</th>
                <td>{formatPrice(periodRevenue)}</td>
                <td>{formatCount(periodOrders)}</td>
              </tr>
            </tbody>
          </table>
        </>
      )}
    </Panel>
  );
}

function TopProductsCard({ products }: { products: TopProduct[] }) {
  const maxUnits = products.reduce((max, product) => Math.max(max, product.units), 0);

  return (
    <Panel
      title="Top products"
      subtitle="Best sellers by units · non-cancelled orders"
      icon={ShoppingBag}
    >
      {products.length === 0 ? (
        <EmptyState
          icon={ShoppingBag}
          title="No sales yet"
          message="Your best-selling products will appear here as orders start coming in."
        />
      ) : (
        <ol className="space-y-3.5">
          {products.map((product, index) => {
            const widthPct =
              maxUnits > 0 ? Math.max((product.units / maxUnits) * 100, 4) : 0;

            return (
              <li key={`${product.name}-${index}`} className="space-y-1.5">
                <div className="flex items-center gap-2.5">
                  <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border border-border bg-background text-xs font-semibold text-accent tabular-nums">
                    {index + 1}
                  </span>
                  <span
                    className="min-w-0 flex-1 truncate text-sm font-medium text-foreground"
                    title={product.name}
                  >
                    {product.name}
                  </span>
                  <span className="shrink-0 whitespace-nowrap text-xs text-muted tabular-nums">
                    {formatCount(product.units)} {product.units === 1 ? "unit" : "units"}
                  </span>
                  <span className="w-24 shrink-0 text-right text-sm font-semibold text-foreground tabular-nums">
                    {formatPrice(Math.round(product.revenue))}
                  </span>
                </div>
                <div
                  aria-hidden="true"
                  className="ml-[34px] h-1.5 overflow-hidden rounded-full bg-background"
                >
                  <div
                    className="h-full rounded-full bg-accent/50"
                    style={{ width: `${widthPct}%` }}
                  />
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </Panel>
  );
}

function LowStockCard({ products }: { products: LowStockProduct[] }) {
  return (
    <Panel
      title="Low stock"
      subtitle={`Products with ${LOW_STOCK_THRESHOLD} or fewer units left`}
      icon={Package}
    >
      {products.length === 0 ? (
        <EmptyState
          icon={PackageCheck}
          title="Well stocked"
          message="No products are running low right now."
        />
      ) : (
        <ul className="divide-y divide-border">
          {products.map((product, index) => {
            const outOfStock = product.stock <= 0;
            return (
              <li
                key={product.id || `${product.name}-${index}`}
                className="flex items-center gap-3 py-3 first:pt-0 last:pb-0"
              >
                <ProductThumb src={product.image_url} alt={product.name} />
                <div className="min-w-0 flex-1">
                  <p
                    className="truncate text-sm font-medium text-foreground"
                    title={product.name}
                  >
                    {product.name}
                  </p>
                  <p className="mt-0.5 text-xs text-muted tabular-nums">
                    {formatPrice(Math.round(product.price))}
                  </p>
                </div>
                <span
                  className={`inline-flex shrink-0 items-center whitespace-nowrap rounded-lg border px-2 py-0.5 text-xs font-medium leading-5 ${
                    outOfStock
                      ? "border-error/20 bg-error/10 text-error"
                      : "border-amber-200 bg-amber-50 text-amber-800"
                  }`}
                >
                  {outOfStock ? "Out of stock" : `${formatCount(product.stock)} left`}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </Panel>
  );
}

function shortOrderId(id: string): string {
  const compact = id.replace(/-/g, "").slice(0, 8).toUpperCase();
  return compact || "—";
}

function RecentOrdersCard({
  orders,
  onViewAll,
}: {
  orders: RecentOrder[];
  onViewAll: () => void;
}) {
  return (
    <Panel
      title="Recent orders"
      subtitle="Latest 5 orders across the store"
      icon={Receipt}
      action={
        <button
          type="button"
          onClick={onViewAll}
          className="-mr-2 inline-flex min-h-[44px] items-center gap-0.5 rounded-xl px-2 text-sm font-medium text-accent transition-colors hover:text-accent-hover"
        >
          <span>View all orders</span>
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </button>
      }
    >
      {orders.length === 0 ? (
        <EmptyState
          icon={Receipt}
          title="No orders yet"
          message="New orders will show up here as soon as customers check out."
        />
      ) : (
        <>
          {/* Desktop table */}
          <div className="hidden md:block">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-border text-xs uppercase tracking-wider text-muted">
                  <th scope="col" className="pb-2 pr-4 font-medium">Order</th>
                  <th scope="col" className="pb-2 pr-4 font-medium">Customer</th>
                  <th scope="col" className="pb-2 pr-4 font-medium">Placed</th>
                  <th scope="col" className="pb-2 pr-4 font-medium">Status</th>
                  <th scope="col" className="pb-2 text-right font-medium">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {orders.map((order, index) => (
                  <tr key={order.id || `order-${index}`}>
                    <td className="whitespace-nowrap py-3 pr-4 align-middle">
                      <span className="font-mono text-xs font-medium text-foreground">
                        #{shortOrderId(order.id)}
                      </span>
                      {order.payment_method && (
                        <span className="ml-2 inline-flex items-center rounded-md border border-border bg-background px-1.5 py-0.5 text-[10px] font-medium uppercase leading-4 tracking-wide text-muted">
                          {order.payment_method}
                        </span>
                      )}
                    </td>
                    <td className="py-3 pr-4 align-middle">
                      <span
                        className="line-clamp-1 max-w-[200px] font-medium text-foreground"
                        title={order.full_name}
                      >
                        {order.full_name}
                      </span>
                    </td>
                    <td className="whitespace-nowrap py-3 pr-4 align-middle text-muted">
                      <time
                        dateTime={order.created_at || undefined}
                        title={
                          order.created_at
                            ? formatISTDate(order.created_at, "datetime")
                            : undefined
                        }
                      >
                        {formatISTDate(order.created_at, "short")}
                      </time>
                    </td>
                    <td className="py-3 pr-4 align-middle">
                      <OrderStatusBadge status={order.status} />
                    </td>
                    <td className="whitespace-nowrap py-3 text-right align-middle font-semibold text-foreground tabular-nums">
                      {formatPrice(Math.round(order.total))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile list */}
          <ul className="divide-y divide-border md:hidden">
            {orders.map((order, index) => (
              <li
                key={order.id || `mobile-order-${index}`}
                className="flex items-start justify-between gap-3 py-3 first:pt-0 last:pb-0"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-foreground">
                    {order.full_name}
                  </p>
                  <p className="mt-0.5 text-xs text-muted">
                    <span className="font-mono">#{shortOrderId(order.id)}</span>
                    {" · "}
                    <time dateTime={order.created_at || undefined}>
                      {formatISTDate(order.created_at, "short")}
                    </time>
                    {order.payment_method ? ` · ${order.payment_method.toUpperCase()}` : ""}
                  </p>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1.5">
                  <span className="text-sm font-semibold text-foreground tabular-nums">
                    {formatPrice(Math.round(order.total))}
                  </span>
                  <OrderStatusBadge status={order.status} />
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </Panel>
  );
}

function FeedbackCard({
  feedback,
  onManage,
  className = "",
}: {
  feedback: FeedbackStats;
  onManage: () => void;
  className?: string;
}) {
  const average = feedback.averageRating;

  return (
    <Panel
      title="Feedback snapshot"
      subtitle="What customers are saying"
      icon={MessageSquareText}
      className={className}
      action={
        <button
          type="button"
          onClick={onManage}
          className="-mr-2 inline-flex min-h-[44px] items-center gap-0.5 rounded-xl px-2 text-sm font-medium text-accent transition-colors hover:text-accent-hover"
        >
          <span>Manage feedback</span>
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </button>
      }
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-background/60 px-3.5 py-3">
          <div className="flex items-center gap-3">
            <p className="font-serif text-3xl font-semibold leading-none text-foreground tabular-nums">
              {average === null ? "—" : average.toFixed(1)}
            </p>
            <div>
              <StarRating
                rating={average ?? 0}
                label={
                  average === null ? "No ratings yet" : `${average.toFixed(1)} out of 5 stars`
                }
              />
              <p className="mt-1 text-xs text-muted">
                {average === null ? "No ratings yet" : "Average customer rating"}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center rounded-lg border border-border bg-white px-2 py-1 text-xs font-medium leading-5 text-muted">
              {formatCount(feedback.total)} total
            </span>
            <span
              className={`inline-flex items-center rounded-lg border px-2 py-1 text-xs font-medium leading-5 ${
                feedback.newCount > 0
                  ? "border-accent/20 bg-accent/10 text-accent"
                  : "border-border bg-white text-muted"
              }`}
            >
              {formatCount(feedback.newCount)} new
            </span>
          </div>
        </div>

        {feedback.recent.length === 0 ? (
          <EmptyState
            icon={MessageSquareText}
            title="No feedback yet"
            message="Customer reviews and messages will appear here."
          />
        ) : (
          <ul className="divide-y divide-border">
            {feedback.recent.map((entry: RecentFeedbackEntry, index: number) => (
              <li
                key={entry.id || `feedback-${index}`}
                className="py-3 first:pt-0 last:pb-0"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <StarRating rating={entry.rating} />
                    <span className="truncate text-sm font-medium text-foreground">
                      {entry.name}
                    </span>
                  </div>
                  <time
                    dateTime={entry.created_at || undefined}
                    title={
                      entry.created_at
                        ? formatISTDate(entry.created_at, "datetime")
                        : undefined
                    }
                    className="shrink-0 text-xs text-muted"
                  >
                    {formatISTDate(entry.created_at, "short")}
                  </time>
                </div>
                <p
                  className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-muted"
                  title={entry.message || undefined}
                >
                  {entry.message || "No message left."}
                </p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Panel>
  );
}

function activityDotClass(action: string): string {
  const normalized = action.toLowerCase();
  if (/(delete|remove|archive|cancel)/.test(normalized)) return "bg-error";
  if (/(create|add|insert|new)/.test(normalized)) return "bg-success";
  if (/(update|edit|status|patch|toggle|restore|read)/.test(normalized)) return "bg-accent";
  return "bg-muted";
}

function ActivityCard({
  entries,
  nowMs,
  className = "",
}: {
  entries: AdminAuditEntry[];
  nowMs: number;
  className?: string;
}) {
  return (
    <Panel
      title="Recent admin activity"
      subtitle="Latest actions recorded in the audit log"
      icon={History}
      className={className}
    >
      {entries.length === 0 ? (
        <EmptyState icon={History} message="No admin activity yet." />
      ) : (
        <ul className="divide-y divide-border">
          {entries.map((entry, index) => {
            const actionLabel = humanizeAction(entry.action);
            const entityLabel = humanizeEntity(entry.entity);

            return (
              <li
                key={entry.id || `activity-${index}`}
                className="flex items-start gap-3 py-2.5 first:pt-0 last:pb-0"
              >
                <span
                  aria-hidden="true"
                  className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${activityDotClass(entry.action)}`}
                />
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-sm leading-snug text-foreground">
                    <span className="font-medium">{actionLabel}</span>
                    <span aria-hidden="true" className="text-muted">
                      ·
                    </span>
                    <span className="inline-flex items-center rounded-md border border-border bg-background px-1.5 py-0.5 text-[11px] font-medium leading-4 text-muted">
                      {entityLabel}
                    </span>
                  </p>
                  <p className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs leading-snug text-muted">
                    <span
                      className="max-w-full truncate"
                      title={entry.admin_email || undefined}
                    >
                      {entry.admin_email || "Unknown admin"}
                    </span>
                    <span aria-hidden="true">·</span>
                    <time
                      dateTime={entry.created_at || undefined}
                      title={
                        entry.created_at
                          ? formatISTDate(entry.created_at, "datetime")
                          : undefined
                      }
                    >
                      {formatRelativeTime(entry.created_at, nowMs)}
                    </time>
                    {entry.created_at && (
                      <span className="hidden text-muted/80 sm:inline">
                        ({formatISTDate(entry.created_at, "datetime")} IST)
                      </span>
                    )}
                  </p>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </Panel>
  );
}

function SkeletonBlock({ className = "" }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={`animate-pulse rounded-xl bg-border/60 motion-reduce:animate-none ${className}`}
    />
  );
}

function DashboardSkeleton() {
  return (
    <div aria-busy="true" aria-live="polite" className="space-y-4 sm:space-y-5">
      <span className="sr-only">Loading dashboard…</span>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {Array.from({ length: 8 }).map((_, index) => (
          <div
            key={index}
            className="rounded-xl border border-border bg-white p-4 sm:p-5"
          >
            <div className="flex items-start justify-between gap-2">
              <SkeletonBlock className="h-4 w-24" />
              <SkeletonBlock className="h-8 w-8" />
            </div>
            <SkeletonBlock className="mt-3 h-7 w-28" />
            <SkeletonBlock className="mt-3 h-3 w-20" />
          </div>
        ))}
      </div>

      <div className="rounded-xl border border-border bg-white p-4 sm:p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <SkeletonBlock className="h-8 w-8" />
            <div className="space-y-1.5">
              <SkeletonBlock className="h-4 w-32" />
              <SkeletonBlock className="h-3 w-44" />
            </div>
          </div>
          <SkeletonBlock className="h-9 w-24" />
        </div>
        <div className="mt-5 flex h-44 items-end gap-3 sm:h-56">
          {[45, 62, 38, 74, 56, 86].map((height, index) => (
            <div
              key={index}
              aria-hidden="true"
              className="flex-1 animate-pulse rounded-t-lg bg-border/60 motion-reduce:animate-none"
              style={{ height: `${height}%` }}
            />
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:gap-5 lg:grid-cols-2">
        {[0, 1].map((panel) => (
          <div
            key={panel}
            className="rounded-xl border border-border bg-white p-4 sm:p-5"
          >
            <div className="flex items-center gap-2.5">
              <SkeletonBlock className="h-8 w-8" />
              <SkeletonBlock className="h-4 w-36" />
            </div>
            <div className="mt-5 space-y-3">
              {[0, 1, 2].map((row) => (
                <SkeletonBlock key={row} className="h-11 w-full" />
              ))}
            </div>
          </div>
        ))}
      </div>

      <div className="rounded-xl border border-border bg-white p-4 sm:p-5">
        <div className="flex items-center gap-2.5">
          <SkeletonBlock className="h-8 w-8" />
          <SkeletonBlock className="h-4 w-36" />
        </div>
        <div className="mt-5 space-y-3">
          {[0, 1, 2, 3, 4].map((row) => (
            <SkeletonBlock key={row} className="h-10 w-full" />
          ))}
        </div>
      </div>
    </div>
  );
}

function DashboardError({
  message,
  loading,
  onRetry,
}: {
  message: string;
  loading: boolean;
  onRetry: () => void;
}) {
  return (
    <div
      role="alert"
      className="rounded-xl border border-border bg-white px-4 py-10 text-center sm:px-6"
    >
      <span className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-xl border border-error/20 bg-error/10 text-error">
        <AlertTriangle className="h-6 w-6" aria-hidden="true" />
      </span>
      <h2 className="mt-4 font-serif text-xl font-semibold text-foreground">
        Couldn&apos;t load the dashboard
      </h2>
      <p className="mx-auto mt-1 max-w-md text-sm leading-relaxed text-muted">
        {message}
      </p>
      <div className="mt-5 flex justify-center">
        <Button type="button" onClick={onRetry} loading={loading}>
          {!loading && <RefreshCw className="h-4 w-4" aria-hidden="true" />}
          <span>{loading ? "Retrying…" : "Retry"}</span>
        </Button>
      </div>
    </div>
  );
}
