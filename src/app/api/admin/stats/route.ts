import { NextResponse } from "next/server";
import type { AdminAuditEntry } from "@/types/database";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireAdmin } from "../_auth";
import {
  CANCELLED_ORDER_STATUS,
  DELIVERED_ORDER_STATUS,
  LOW_STOCK_LIMIT,
  LOW_STOCK_THRESHOLD,
  MONTHLY_WINDOW,
  PENDING_ORDER_STATUSES,
  RECENT_ACTIVITY_LIMIT,
  RECENT_FEEDBACK_LIMIT,
  RECENT_ORDERS_LIMIT,
  TOP_PRODUCTS_LIMIT,
  formatYearMonthLabel,
  istDateKey,
  istYearMonth,
  istYearMonthOf,
  parseDateValue,
  roundTo,
  shiftYearMonth,
  toFiniteNumber,
  yearMonthKey,
  type AdminStats,
  type FeedbackStats,
  type LowStockProduct,
  type MonthlyRevenuePoint,
  type RecentFeedbackEntry,
  type RecentOrder,
  type TopProduct,
} from "@/lib/admin/stats";

export const dynamic = "force-dynamic";

const STATS_ERROR = "Unable to load dashboard stats";

interface OrderRow {
  id: string | null;
  full_name: string | null;
  total: number | string | null;
  status: string | null;
  created_at: string | null;
  payment_method: string | null;
}

interface OrderItemRow {
  order_id: string | null;
  product_name: string | null;
  quantity: number | string | null;
  unit_price: number | string | null;
}

interface ProductRow {
  id: string | null;
  name: string | null;
  stock: number | string | null;
  price: number | string | null;
  image_url: string | null;
}

interface ProfileRow {
  id: string | null;
  created_at: string | null;
}

interface FeedbackRow {
  id: string | null;
  name: string | null;
  rating: number | string | null;
  message: string | null;
  status: string | null;
  created_at: string | null;
}

function asString(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function normalizeStatus(value: unknown): string {
  return asString(value).trim().toLowerCase();
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Newest first; entries without a valid date are pushed to the end. */
function compareDatesDesc(a: Date | null, b: Date | null): number {
  if (a && b) return b.getTime() - a.getTime();
  if (a) return -1;
  if (b) return 1;
  return 0;
}

function buildAdminStats(input: {
  orders: OrderRow[];
  orderItems: OrderItemRow[];
  lowStockProducts: ProductRow[];
  profiles: ProfileRow[];
  feedback: FeedbackRow[];
  activity: AdminAuditEntry[];
  now: Date;
}): AdminStats {
  const { orders, orderItems, lowStockProducts, profiles, feedback, activity, now } = input;

  // All month boundaries follow the Asia/Kolkata (IST) calendar.
  const currentMonth = istYearMonthOf(now);
  const currentMonthKey = yearMonthKey(currentMonth);
  const previousMonthKey = yearMonthKey(shiftYearMonth(currentMonth, -1));
  const todayKey = istDateKey(now);

  // Rolling window of the last 6 IST months including the current one, oldest first.
  const monthlyPoints: Array<{ key: string; label: string; revenue: number; orders: number }> = [];
  const monthlyIndex = new Map<string, number>();
  for (let offset = -(MONTHLY_WINDOW - 1); offset <= 0; offset += 1) {
    const ym = shiftYearMonth(currentMonth, offset);
    const key = yearMonthKey(ym);
    monthlyIndex.set(key, monthlyPoints.length);
    monthlyPoints.push({
      key,
      label: formatYearMonthLabel(ym),
      revenue: 0,
      orders: 0,
    });
  }

  let allTimeRevenue = 0;
  let thisMonthRevenue = 0;
  let lastMonthRevenue = 0;
  let todayRevenue = 0;
  let ordersThisMonth = 0;
  let pendingOrders = 0;
  let deliveredOrders = 0;
  let cancelledOrders = 0;
  let nonCancelledOrders = 0;

  // Only these orders contribute to top products.
  const nonCancelledOrderIds = new Set<string>();
  const orderCandidates: Array<{
    order: OrderRow;
    status: string;
    total: number;
    created: Date | null;
  }> = [];

  for (const order of orders) {
    const id = asString(order.id);
    const status = normalizeStatus(order.status);
    const total = toFiniteNumber(order.total);
    const created = parseDateValue(order.created_at);

    orderCandidates.push({ order, status, total, created });

    if (status === CANCELLED_ORDER_STATUS) {
      // Cancelled orders never count toward revenue, monthly buckets or top products.
      cancelledOrders += 1;
      continue;
    }

    nonCancelledOrders += 1;
    allTimeRevenue += total;
    if (id) nonCancelledOrderIds.add(id);

    if (PENDING_ORDER_STATUSES.includes(status)) pendingOrders += 1;
    if (status === DELIVERED_ORDER_STATUS) deliveredOrders += 1;

    if (!created) continue;

    const monthKey = istYearMonth(created);
    if (monthKey === currentMonthKey) {
      thisMonthRevenue += total;
      ordersThisMonth += 1;
      if (istDateKey(created) === todayKey) todayRevenue += total;
    } else if (monthKey === previousMonthKey) {
      lastMonthRevenue += total;
    }

    const bucket = monthlyIndex.get(monthKey);
    if (bucket !== undefined) {
      monthlyPoints[bucket].revenue += total;
      monthlyPoints[bucket].orders += 1;
    }
  }

  const monthChangePct =
    lastMonthRevenue === 0
      ? null
      : roundTo(((thisMonthRevenue - lastMonthRevenue) / lastMonthRevenue) * 100, 1);

  const averageValue =
    nonCancelledOrders === 0 ? 0 : Math.round(allTimeRevenue / nonCancelledOrders);

  const recentOrders: RecentOrder[] = [...orderCandidates]
    .sort((a, b) => compareDatesDesc(a.created, b.created))
    .slice(0, RECENT_ORDERS_LIMIT)
    .map(({ order, status, total, created }) => ({
      id: asString(order.id),
      full_name: asString(order.full_name).trim() || "Guest",
      total,
      status: status || "unknown",
      created_at: created ? created.toISOString() : asString(order.created_at),
      payment_method: normalizeStatus(order.payment_method),
    }));

  // Top products: aggregate order items that belong to non-cancelled orders,
  // grouped by product name.
  const productTotals = new Map<string, { name: string; units: number; revenue: number }>();
  for (const item of orderItems) {
    const orderId = asString(item.order_id);
    if (!orderId || !nonCancelledOrderIds.has(orderId)) continue;

    const name = asString(item.product_name).trim() || "Unnamed product";
    const quantity = Math.max(0, toFiniteNumber(item.quantity));
    const unitPrice = Math.max(0, toFiniteNumber(item.unit_price));

    const entry = productTotals.get(name) ?? { name, units: 0, revenue: 0 };
    entry.units += quantity;
    entry.revenue += unitPrice * quantity;
    productTotals.set(name, entry);
  }

  const topProducts: TopProduct[] = [...productTotals.values()]
    .filter((product) => product.units > 0 || product.revenue > 0)
    .sort(
      (a, b) =>
        b.units - a.units ||
        b.revenue - a.revenue ||
        a.name.localeCompare(b.name)
    )
    .slice(0, TOP_PRODUCTS_LIMIT)
    .map((product) => ({
      name: product.name,
      units: product.units,
      revenue: Math.round(product.revenue),
    }));

  const lowStock: LowStockProduct[] = lowStockProducts
    .map((product) => ({
      id: asString(product.id),
      name: asString(product.name).trim() || "Unnamed product",
      stock: toFiniteNumber(product.stock),
      price: toFiniteNumber(product.price),
      image_url: asString(product.image_url).trim(),
    }))
    .filter((product) => product.stock <= LOW_STOCK_THRESHOLD)
    .sort((a, b) => a.stock - b.stock || a.name.localeCompare(b.name))
    .slice(0, LOW_STOCK_LIMIT);

  let newCustomersThisMonth = 0;
  for (const profile of profiles) {
    const created = parseDateValue(profile.created_at);
    if (created && istYearMonth(created) === currentMonthKey) newCustomersThisMonth += 1;
  }

  const feedbackRows = feedback.map((row) => ({
    row,
    status: normalizeStatus(row.status),
    rating: toFiniteNumber(row.rating),
    created: parseDateValue(row.created_at),
  }));

  const validRatings = feedbackRows
    .map((entry) => entry.rating)
    .filter((rating) => rating >= 1 && rating <= 5);

  const averageRating =
    validRatings.length > 0
      ? roundTo(validRatings.reduce((sum, rating) => sum + rating, 0) / validRatings.length, 1)
      : null;

  const newFeedbackCount = feedbackRows.filter((entry) => entry.status === "new").length;

  const recentFeedback: RecentFeedbackEntry[] = [...feedbackRows]
    .sort((a, b) => compareDatesDesc(a.created, b.created))
    .slice(0, RECENT_FEEDBACK_LIMIT)
    .map(({ row, rating, created }) => ({
      id: asString(row.id),
      name: asString(row.name).trim() || "Anonymous",
      rating: Math.min(5, Math.max(0, Math.round(rating))),
      message: asString(row.message).trim(),
      created_at: created ? created.toISOString() : asString(row.created_at),
    }));

  const feedbackStats: FeedbackStats = {
    total: feedback.length,
    newCount: newFeedbackCount,
    averageRating,
    recent: recentFeedback,
  };

  const recentActivity: AdminAuditEntry[] = activity.map((entry) => ({
    id: asString(entry.id),
    admin_email: asString(entry.admin_email),
    action: asString(entry.action),
    entity: asString(entry.entity),
    entity_id: typeof entry.entity_id === "string" ? entry.entity_id : null,
    details: isRecord(entry.details) ? entry.details : null,
    created_at: asString(entry.created_at),
  }));

  const monthly: MonthlyRevenuePoint[] = monthlyPoints.map((point) => ({
    month: point.key,
    label: point.label,
    revenue: Math.round(point.revenue),
    orders: point.orders,
  }));

  return {
    generatedAt: now.toISOString(),
    revenue: {
      allTime: Math.round(allTimeRevenue),
      thisMonth: Math.round(thisMonthRevenue),
      lastMonth: Math.round(lastMonthRevenue),
      monthChangePct,
      today: Math.round(todayRevenue),
    },
    orders: {
      total: orders.length,
      thisMonth: ordersThisMonth,
      pending: pendingOrders,
      delivered: deliveredOrders,
      cancelled: cancelledOrders,
      averageValue,
    },
    customers: {
      total: profiles.length,
      newThisMonth: newCustomersThisMonth,
    },
    lowStock,
    topProducts,
    monthly,
    recentOrders,
    feedback: feedbackStats,
    recentActivity,
  };
}

export async function GET() {
  const { errorResponse } = await requireAdmin();
  if (errorResponse) return errorResponse;

  try {
    const admin = createAdminClient();

    const [ordersRes, orderItemsRes, productsRes, profilesRes, feedbackRes, auditRes] =
      await Promise.all([
        admin
          .from("orders")
          .select("id, full_name, total, status, created_at, payment_method")
          .order("created_at", { ascending: false }),
        admin.from("order_items").select("order_id, product_name, quantity, unit_price"),
        admin
          .from("products")
          .select("id, name, stock, price, image_url")
          .lte("stock", LOW_STOCK_THRESHOLD)
          .order("stock", { ascending: true })
          .order("name", { ascending: true })
          .limit(LOW_STOCK_LIMIT),
        admin.from("profiles").select("id, created_at"),
        admin
          .from("feedback")
          .select("id, name, rating, message, status, created_at")
          .order("created_at", { ascending: false }),
        admin
          .from("admin_audit_log")
          .select("id, admin_email, action, entity, entity_id, details, created_at")
          .order("created_at", { ascending: false })
          .limit(RECENT_ACTIVITY_LIMIT),
      ]);

    const queries: Array<{ source: string; error: { message?: string } | null }> = [
      { source: "orders", error: ordersRes.error },
      { source: "order_items", error: orderItemsRes.error },
      { source: "products", error: productsRes.error },
      { source: "profiles", error: profilesRes.error },
      { source: "feedback", error: feedbackRes.error },
      { source: "admin_audit_log", error: auditRes.error },
    ];
    const failed = queries.filter((query) => query.error);

    if (failed.length > 0) {
      for (const query of failed) {
        console.error(
          `Failed to load ${query.source} for dashboard stats:`,
          query.error?.message ?? query.error
        );
      }
      return NextResponse.json({ error: STATS_ERROR }, { status: 500 });
    }

    const stats = buildAdminStats({
      orders: (ordersRes.data ?? []) as OrderRow[],
      orderItems: (orderItemsRes.data ?? []) as OrderItemRow[],
      lowStockProducts: (productsRes.data ?? []) as ProductRow[],
      profiles: (profilesRes.data ?? []) as ProfileRow[],
      feedback: (feedbackRes.data ?? []) as FeedbackRow[],
      activity: (auditRes.data ?? []) as AdminAuditEntry[],
      now: new Date(),
    });

    return NextResponse.json(
      { stats },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("Unexpected error while loading dashboard stats:", error);
    return NextResponse.json({ error: STATS_ERROR }, { status: 500 });
  }
}
