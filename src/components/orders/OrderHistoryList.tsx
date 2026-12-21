"use client";

import { useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  Check,
  CheckCircle2,
  MapPin,
  Package,
  Phone,
  RotateCcw,
  ShoppingBag,
  Wallet,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { readCart } from "@/lib/cart/cart-storage";
import { useCart } from "@/lib/cart/use-cart";
import type { OrderProductMap } from "@/lib/orders";
import { formatPrice } from "@/lib/utils/format";
import type { Order, OrderItem, OrderStatus, Product } from "@/types/database";

interface OrderHistoryListProps {
  orders: Order[];
  /** Product lookup keyed by product id, used for thumbnails, links and "Buy again". */
  products?: OrderProductMap;
  /** Tighter spacing for narrow columns such as the profile page. */
  compact?: boolean;
  /** Show only the newest N orders, with a "View all orders" link when more exist. */
  limit?: number;
}

const PROGRESS_STEPS: { status: OrderStatus; label: string }[] = [
  { status: "placed", label: "Placed" },
  { status: "packed", label: "Packed" },
  { status: "shipped", label: "Shipped" },
  { status: "delivered", label: "Delivered" },
];

const STATUS_STYLES: Record<
  OrderStatus | "unknown",
  { label: string; badge: string; dot: string }
> = {
  placed: {
    label: "Placed",
    badge: "bg-background border-border text-foreground",
    dot: "bg-muted",
  },
  packed: {
    label: "Packed",
    badge: "bg-amber-50 border-amber-200 text-amber-800",
    dot: "bg-amber-500",
  },
  shipped: {
    label: "Shipped",
    badge: "bg-sky-50 border-sky-200 text-sky-800",
    dot: "bg-sky-500",
  },
  delivered: {
    label: "Delivered",
    badge: "bg-success/10 border-success/30 text-success",
    dot: "bg-success",
  },
  cancelled: {
    label: "Cancelled",
    badge: "bg-error/10 border-error/30 text-error",
    dot: "bg-error",
  },
  unknown: {
    label: "Order",
    badge: "bg-background border-border text-foreground",
    dot: "bg-muted",
  },
};

interface VariantLookupRow {
  id: string;
  product_id: string;
  label: string;
  price: number;
  stock: number;
}

interface BuyAgainFeedback {
  kind: "success" | "error";
  message: string;
}

type PlannedLine = {
  product: Product;
  quantity: number;
  variant: VariantLookupRow | null;
};

function normalizeStatus(status: string): OrderStatus | "unknown" {
  const value = status.toLowerCase();
  if (
    value === "placed" ||
    value === "packed" ||
    value === "shipped" ||
    value === "delivered" ||
    value === "cancelled"
  ) {
    return value;
  }
  return "unknown";
}

function formatOrderDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  });
}

function formatPaymentMethod(method: string): string {
  const value = method.toLowerCase();
  if (value === "cod") return "Cash on Delivery";
  if (value === "upi") return "UPI on Delivery";
  return method.toUpperCase();
}

function cartTotalQuantity(): number {
  return readCart().reduce((sum, cartItem) => sum + cartItem.quantity, 0);
}

function StatusBadge({ status }: { status: string }) {
  const key = normalizeStatus(status);
  const style = STATUS_STYLES[key];
  const label =
    key === "unknown"
      ? status.charAt(0).toUpperCase() + status.slice(1).toLowerCase()
      : style.label;

  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-xs font-medium ${style.badge}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${style.dot}`} aria-hidden="true" />
      {label}
    </span>
  );
}

function StatusTracker({ status }: { status: string }) {
  const key = normalizeStatus(status);

  if (key === "cancelled") {
    return (
      <div className="flex items-start gap-2.5 rounded-xl border border-error/30 bg-error/10 px-3.5 py-3 text-sm text-error">
        <XCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        <p className="min-w-0 leading-relaxed">
          This order was cancelled and won&apos;t be delivered. Any refund due is
          handled as per our{" "}
          <Link
            href="/policies/refunds"
            className="font-medium underline underline-offset-2 hover:text-error/80"
          >
            Returns &amp; Refund Policy
          </Link>
          .
        </p>
      </div>
    );
  }

  const currentIndex = Math.max(
    0,
    PROGRESS_STEPS.findIndex((step) => step.status === key)
  );

  return (
    <ol
      aria-label="Order progress"
      className="grid grid-cols-4 rounded-xl border border-border bg-background/70 px-2 pb-2.5 pt-3 sm:px-4"
    >
      {PROGRESS_STEPS.map((step, index) => {
        const isDone = index < currentIndex;
        const isCurrent = index === currentIndex;
        return (
          <li
            key={step.status}
            aria-current={isCurrent ? "step" : undefined}
            className="relative flex flex-col items-center text-center"
          >
            {index > 0 && (
              <span
                aria-hidden="true"
                className={`absolute right-1/2 top-[11px] h-0.5 w-full -translate-y-1/2 ${
                  index <= currentIndex ? "bg-accent" : "bg-border"
                }`}
              />
            )}
            <span
              className={`relative z-10 flex h-6 w-6 items-center justify-center rounded-full border-2 ${
                isDone
                  ? "border-accent bg-accent text-white"
                  : isCurrent
                    ? "border-accent bg-white text-accent ring-4 ring-accent/15"
                    : "border-border bg-white text-muted"
              }`}
            >
              {isDone ? (
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <span
                  aria-hidden="true"
                  className={`h-1.5 w-1.5 rounded-full ${
                    isCurrent ? "bg-accent" : "bg-border"
                  }`}
                />
              )}
            </span>
            <span
              className={`mt-1.5 text-[11px] font-medium sm:text-xs ${
                isCurrent
                  ? "text-accent"
                  : isDone
                    ? "text-foreground"
                    : "text-muted"
              }`}
            >
              {step.label}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

function ItemThumbnail({
  product,
  name,
}: {
  product: Product | undefined;
  name: string;
}) {
  if (product?.image_url) {
    return (
      <img
        src={product.image_url}
        alt=""
        width={56}
        height={56}
        loading="lazy"
        decoding="async"
        draggable={false}
        className="h-12 w-12 sm:h-14 sm:w-14 shrink-0 rounded-lg border border-border bg-background object-cover"
      />
    );
  }

  return (
    <span
      role="img"
      aria-label={`${name} has no image`}
      className="flex h-12 w-12 sm:h-14 sm:w-14 shrink-0 items-center justify-center rounded-lg border border-border bg-background text-muted"
    >
      <Package className="h-5 w-5" aria-hidden="true" />
    </span>
  );
}

function OrderLineItem({
  item,
  product,
  showAvailability,
}: {
  item: OrderItem;
  product: Product | undefined;
  showAvailability: boolean;
}) {
  const lineTotal = item.unit_price * item.quantity;
  const variantLabel = item.variant_label?.trim();
  const availability = !product
    ? "No longer available"
    : product.stock <= 0
      ? "Out of stock"
      : null;

  return (
    <li className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
      {product ? (
        <Link
          href={`/products/${product.slug}`}
          aria-label={`View ${item.product_name}`}
          className="shrink-0 rounded-lg"
        >
          <ItemThumbnail product={product} name={item.product_name} />
        </Link>
      ) : (
        <ItemThumbnail product={undefined} name={item.product_name} />
      )}

      <div className="min-w-0 flex-1">
        {product ? (
          <Link
            href={`/products/${product.slug}`}
            className="break-words text-sm font-medium text-foreground transition-colors hover:text-accent"
          >
            {item.product_name}
          </Link>
        ) : (
          <p className="break-words text-sm font-medium text-foreground">
            {item.product_name}
          </p>
        )}

        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted">
          {variantLabel && (
            <span className="inline-flex items-center rounded-md border border-border bg-background px-1.5 py-0.5 text-[11px] font-medium text-foreground">
              {variantLabel}
            </span>
          )}
          <span>× {item.quantity}</span>
          {showAvailability && availability && (
            <span className="text-error/80">{availability}</span>
          )}
        </div>
      </div>

      <div className="shrink-0 text-right">
        <p className="whitespace-nowrap text-sm font-semibold text-foreground">
          {formatPrice(lineTotal)}
        </p>
        {item.quantity > 1 && (
          <p className="mt-0.5 whitespace-nowrap text-xs text-muted">
            {formatPrice(item.unit_price)} each
          </p>
        )}
      </div>
    </li>
  );
}

function OrderCard({
  order,
  products,
  compact,
}: {
  order: Order;
  products: OrderProductMap | undefined;
  compact: boolean;
}) {
  const { addItem } = useCart();
  const [buying, setBuying] = useState(false);
  const [feedback, setFeedback] = useState<BuyAgainFeedback | null>(null);

  const orderNumber = order.id.slice(0, 8).toUpperCase();
  const headingId = `order-${order.id}-heading`;
  const items = order.order_items ?? [];
  const status = normalizeStatus(order.status);
  const paymentLabel = formatPaymentMethod(order.payment_method);
  const hasProductLookup = products !== undefined;

  const handleBuyAgain = async () => {
    if (buying) return;
    setBuying(true);
    setFeedback(null);

    try {
      const beforeCount = cartTotalQuantity();

      // 1. Keep only lines whose product still exists.
      const withProduct: { item: OrderItem; product: Product }[] = [];
      let skipped = 0;

      for (const item of items) {
        const product = item.product_id ? products?.[item.product_id] : undefined;
        if (!product) {
          skipped += 1;
          continue;
        }
        withProduct.push({ item, product });
      }

      // 2. For lines bought in a pack size, fetch the live variant rows
      //    (price and stock can change after the order was placed).
      const variantProductIds = Array.from(
        new Set(
          withProduct
            .filter(({ item }) => Boolean(item.variant_label?.trim()))
            .map(({ product }) => product.id)
        )
      );

      const variantsByProduct = new Map<string, VariantLookupRow[]>();
      if (variantProductIds.length > 0) {
        const { createClient } = await import("@/lib/supabase/client");
        const supabase = createClient();
        const { data, error } = await supabase
          .from("product_variants")
          .select("id, product_id, label, price, stock")
          .in("product_id", variantProductIds);

        if (!error && data) {
          for (const row of data as VariantLookupRow[]) {
            const list = variantsByProduct.get(row.product_id) ?? [];
            list.push(row);
            variantsByProduct.set(row.product_id, list);
          }
        }
      }

      // 3. Work out which lines can be added back.
      const planned: PlannedLine[] = [];

      for (const { item, product } of withProduct) {
        const label = item.variant_label?.trim();
        const variant = label
          ? (variantsByProduct
              .get(product.id)
              ?.find(
                (row) => row.label.trim().toLowerCase() === label.toLowerCase()
              ) ?? null)
          : null;

        if (variant) {
          if (variant.stock <= 0) {
            skipped += 1;
            continue;
          }
          planned.push({ product, quantity: item.quantity, variant });
        } else {
          // No pack size on the order, or that pack size is no longer sold:
          // fall back to the base product and let addItem enforce stock.
          if (product.stock <= 0) {
            skipped += 1;
            continue;
          }
          planned.push({ product, quantity: item.quantity, variant: null });
        }
      }

      // 4. addItem adds one unit per call and caps at live stock.
      for (const line of planned) {
        if (line.variant) {
          const variant = line.variant;
          for (let i = 0; i < line.quantity; i++) {
            addItem(line.product, {
              variantId: variant.id,
              variantLabel: variant.label,
              price: variant.price,
              stock: variant.stock,
            });
          }
        } else {
          for (let i = 0; i < line.quantity; i++) {
            addItem(line.product);
          }
        }
      }

      const added = Math.max(0, cartTotalQuantity() - beforeCount);

      if (added === 0) {
        setFeedback({
          kind: "error",
          message:
            planned.length === 0
              ? "Those items are currently out of stock."
              : "You already have the maximum available quantity of these items in your cart.",
        });
        return;
      }

      const skippedNote =
        skipped > 0
          ? ` ${skipped} unavailable ${skipped === 1 ? "item was" : "items were"} skipped.`
          : "";

      setFeedback({
        kind: "success",
        message: `Added ${added} ${added === 1 ? "item" : "items"} to your cart.${skippedNote}`,
      });
    } catch {
      setFeedback({
        kind: "error",
        message: "Couldn't add these items right now. Please try again.",
      });
    } finally {
      setBuying(false);
    }
  };

  return (
    <article
      aria-labelledby={headingId}
      className={`space-y-4 rounded-xl border border-border bg-white ${
        compact ? "p-4" : "p-4 sm:p-6"
      }`}
    >
      <header className="flex flex-wrap items-start justify-between gap-2 sm:gap-3">
        <div className="min-w-0">
          <h2
            id={headingId}
            className="text-base font-semibold text-foreground"
          >
            Order #{orderNumber}
          </h2>
          <p className="mt-1 text-xs text-muted">
            Placed on {formatOrderDate(order.created_at)} · {paymentLabel}
          </p>
        </div>
        <StatusBadge status={order.status} />
      </header>

      <StatusTracker status={order.status} />

      {items.length > 0 ? (
        <ul className="divide-y divide-border/70">
          {items.map((item) => (
            <OrderLineItem
              key={item.id}
              item={item}
              product={item.product_id ? products?.[item.product_id] : undefined}
              showAvailability={hasProductLookup}
            />
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted">
          No items were recorded for this order.
        </p>
      )}

      <div className="grid grid-cols-1 gap-4 border-t border-border pt-4 sm:grid-cols-2 sm:gap-6">
        <div className="min-w-0 space-y-2 text-sm">
          <p className="flex items-start gap-2 text-muted">
            <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
            <span className="min-w-0 break-words">
              <span className="font-medium text-foreground">
                {order.full_name}
              </span>
              <br />
              {order.address_line}, {order.city}, {order.state} – {order.pincode}
            </span>
          </p>
          <p className="flex items-start gap-2 text-muted">
            <Phone className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
            <span className="break-words">{order.mobile}</span>
          </p>
          <p className="flex items-start gap-2 text-muted">
            <Wallet className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
            <span className="break-words">{paymentLabel}</span>
          </p>
        </div>

        <dl className="space-y-1.5 text-sm sm:justify-self-end sm:w-full sm:max-w-[240px]">
          <div className="flex items-center justify-between gap-4">
            <dt className="text-muted">Subtotal</dt>
            <dd className="font-medium text-foreground">
              {formatPrice(order.subtotal)}
            </dd>
          </div>
          <div className="flex items-center justify-between gap-4">
            <dt className="text-muted">Delivery</dt>
            <dd className="font-medium text-foreground">
              {order.delivery_fee === 0 ? "Free" : formatPrice(order.delivery_fee)}
            </dd>
          </div>
          <div className="flex items-center justify-between gap-4 border-t border-border pt-1.5">
            <dt className="font-semibold text-foreground">Total</dt>
            <dd className="text-base font-semibold text-foreground">
              {formatPrice(order.total)}
            </dd>
          </div>
        </dl>
      </div>

      <div className="flex flex-col gap-2.5 border-t border-border pt-4">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <Button
            type="button"
            variant="outline"
            onClick={handleBuyAgain}
            loading={buying}
            disabled={buying || items.length === 0}
            aria-label={`Buy again: add items from order ${orderNumber} to your cart`}
            className="shrink-0"
          >
            {!buying && (
              <RotateCcw className="h-4 w-4 shrink-0" aria-hidden="true" />
            )}
            <span>Buy again</span>
          </Button>

          <div
            role="status"
            aria-live="polite"
            aria-atomic="true"
            className="min-w-0"
          >
            {feedback && (
              <p
                className={`flex flex-wrap items-center gap-x-2 gap-y-1 text-sm leading-relaxed ${
                  feedback.kind === "success" ? "text-success" : "text-error"
                }`}
              >
                {feedback.kind === "success" ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                ) : (
                  <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                )}
                <span className="min-w-0">{feedback.message}</span>
                {feedback.kind === "success" && (
                  <Link
                    href="/cart"
                    className="inline-flex min-h-[44px] items-center gap-1 font-medium text-accent underline underline-offset-2 transition-colors hover:text-accent-hover"
                  >
                    <span>View cart</span>
                    <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                  </Link>
                )}
              </p>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}

function EmptyOrders() {
  return (
    <div className="rounded-xl border border-border bg-white p-8 text-center">
      <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl border border-border bg-background text-accent">
        <ShoppingBag className="h-5 w-5" aria-hidden="true" />
      </div>
      <p className="text-base font-medium text-foreground">No orders yet</p>
      <p className="mx-auto mt-1 max-w-xs text-sm leading-relaxed text-muted">
        Explore our homemade essentials and place your first order — we&apos;d
        love to cook for you.
      </p>
      <div className="mt-5 flex justify-center">
        <Link
          href="/products"
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-accent bg-accent px-5 py-2.5 text-base font-medium text-white transition-colors hover:bg-accent-hover active:scale-[0.99]"
        >
          Browse products
        </Link>
      </div>
    </div>
  );
}

export function OrderHistoryList({
  orders,
  products,
  compact = false,
  limit,
}: OrderHistoryListProps) {
  if (orders.length === 0) {
    return <EmptyOrders />;
  }

  const visibleOrders =
    typeof limit === "number" && limit > 0 ? orders.slice(0, limit) : orders;
  const hasMore = visibleOrders.length < orders.length;

  return (
    <div className="space-y-4">
      <ol className="space-y-4">
        {visibleOrders.map((order) => (
          <li key={order.id}>
            <OrderCard order={order} products={products} compact={compact} />
          </li>
        ))}
      </ol>

      {hasMore && (
        <div className="flex justify-center pt-1">
          <Link
            href="/orders"
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-border bg-white px-4 py-2.5 text-sm font-medium text-foreground transition-colors hover:border-accent/50 hover:text-accent"
          >
            <span>View all orders</span>
            <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
          </Link>
        </div>
      )}
    </div>
  );
}
