import type { AdminAuditEntry } from "@/types/database";

/**
 * Shared types and pure helpers for the admin dashboard stats endpoint and UI.
 * This module has no server-only imports so it can be used by both the route
 * handler and the client component.
 */

export const IST_TIME_ZONE = "Asia/Kolkata";

export const LOW_STOCK_THRESHOLD = 5;
export const LOW_STOCK_LIMIT = 6;
export const TOP_PRODUCTS_LIMIT = 5;
export const RECENT_ORDERS_LIMIT = 5;
export const RECENT_FEEDBACK_LIMIT = 3;
export const RECENT_ACTIVITY_LIMIT = 12;
export const MONTHLY_WINDOW = 6;

export const CANCELLED_ORDER_STATUS = "cancelled";
export const DELIVERED_ORDER_STATUS = "delivered";
export const PENDING_ORDER_STATUSES: readonly string[] = [
  "placed",
  "packed",
  "shipped",
];

export interface RevenueStats {
  /** Sum of `total` for non-cancelled orders, all time. */
  allTime: number;
  /** Non-cancelled revenue placed in the current IST month. */
  thisMonth: number;
  /** Non-cancelled revenue placed in the previous IST month. */
  lastMonth: number;
  /** ((thisMonth - lastMonth) / lastMonth) * 100, 1 decimal; null when lastMonth is 0. */
  monthChangePct: number | null;
  /** Non-cancelled revenue placed today (IST date). */
  today: number;
}

export interface OrderStats {
  /** Every order, including cancelled ones. */
  total: number;
  /** Non-cancelled orders placed in the current IST month. */
  thisMonth: number;
  /** Orders currently in placed, packed or shipped. */
  pending: number;
  delivered: number;
  cancelled: number;
  /** allTime revenue / non-cancelled order count, rounded to whole rupees. */
  averageValue: number;
}

export interface CustomerStats {
  total: number;
  newThisMonth: number;
}

export interface LowStockProduct {
  id: string;
  name: string;
  stock: number;
  price: number;
  image_url: string;
}

export interface TopProduct {
  name: string;
  units: number;
  revenue: number;
}

export interface MonthlyRevenuePoint {
  /** IST month key, `YYYY-MM`. */
  month: string;
  /** Human label, e.g. `Jul 2026`. */
  label: string;
  revenue: number;
  orders: number;
}

export interface RecentOrder {
  id: string;
  full_name: string;
  total: number;
  status: string;
  created_at: string;
  payment_method: string;
}

export interface RecentFeedbackEntry {
  id: string;
  name: string;
  rating: number;
  message: string;
  created_at: string;
}

export interface FeedbackStats {
  total: number;
  /** Feedback entries whose status is `new`. */
  newCount: number;
  /** Mean rating across rated feedback, 1 decimal; null when there are no ratings. */
  averageRating: number | null;
  recent: RecentFeedbackEntry[];
}

export interface AdminStats {
  generatedAt: string;
  revenue: RevenueStats;
  orders: OrderStats;
  customers: CustomerStats;
  lowStock: LowStockProduct[];
  topProducts: TopProduct[];
  monthly: MonthlyRevenuePoint[];
  recentOrders: RecentOrder[];
  feedback: FeedbackStats;
  recentActivity: AdminAuditEntry[];
}

export interface AdminStatsResponse {
  stats: AdminStats;
}

/** A calendar month in the IST calendar. `month` is 1-12. */
export interface YearMonth {
  year: number;
  month: number;
}

/**
 * Returns a finite number for numeric DB values, falling back to 0 for
 * null / undefined / NaN / non-numeric strings.
 */
export function toFiniteNumber(value: unknown): number {
  if (typeof value === "number") return Number.isFinite(value) ? value : 0;
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : 0;
  }
  return 0;
}

/** Rounds to a fixed number of decimals and normalises -0 to 0. */
export function roundTo(value: number, decimals = 0): number {
  if (!Number.isFinite(value)) return 0;
  const factor = 10 ** decimals;
  const rounded = Math.round(value * factor) / factor;
  return Object.is(rounded, -0) ? 0 : rounded;
}

/**
 * Robustly parses a timestamp coming from the database or JSON. Returns null
 * for missing or unparseable values instead of an Invalid Date.
 */
export function parseDateValue(value: unknown): Date | null {
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value;
  }
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  const parsed = new Date(trimmed);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

const istPartsFormatter = new Intl.DateTimeFormat("en-US", {
  timeZone: IST_TIME_ZONE,
  calendar: "gregory",
  numberingSystem: "latn",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** Calendar year, month (1-12) and day of `date` as seen in Asia/Kolkata. */
export function istDateParts(date: Date): { year: number; month: number; day: number } {
  const parts = istPartsFormatter.formatToParts(date);
  let year = Number.NaN;
  let month = Number.NaN;
  let day = Number.NaN;

  for (const part of parts) {
    if (part.type === "year") year = Number(part.value);
    else if (part.type === "month") month = Number(part.value);
    else if (part.type === "day") day = Number(part.value);
  }

  if (!Number.isFinite(year) || !Number.isFinite(month) || !Number.isFinite(day)) {
    // Defensive fallback; should never be needed with a valid Date.
    return {
      year: date.getUTCFullYear(),
      month: date.getUTCMonth() + 1,
      day: date.getUTCDate(),
    };
  }

  return { year, month, day };
}

function pad2(value: number): string {
  return String(value).padStart(2, "0");
}

/** `YYYY-MM` key for a YearMonth. */
export function yearMonthKey(ym: YearMonth): string {
  return `${ym.year}-${pad2(ym.month)}`;
}

/** `YYYY-MM` key of the IST calendar month that `date` falls in. */
export function istYearMonth(date: Date): string {
  return yearMonthKey(istDateParts(date));
}

/** `YYYY-MM-DD` key of the IST calendar date that `date` falls in. */
export function istDateKey(date: Date): string {
  const { year, month, day } = istDateParts(date);
  return `${year}-${pad2(month)}-${pad2(day)}`;
}

/** The IST calendar month that `date` falls in. */
export function istYearMonthOf(date: Date): YearMonth {
  const { year, month } = istDateParts(date);
  return { year, month };
}

/** Adds `delta` months to a YearMonth, rolling the year over as needed. */
export function shiftYearMonth(ym: YearMonth, delta: number): YearMonth {
  const total = ym.year * 12 + (ym.month - 1) + delta;
  const year = Math.floor(total / 12);
  const month = total - year * 12 + 1;
  return { year, month };
}

const monthShortFormatter = new Intl.DateTimeFormat("en-IN", {
  month: "short",
  timeZone: "UTC",
});

/** Label such as `Jul 2026` for a YearMonth. */
export function formatYearMonthLabel(ym: YearMonth): string {
  const date = new Date(Date.UTC(ym.year, ym.month - 1, 1));
  return `${monthShortFormatter.format(date)} ${ym.year}`;
}
