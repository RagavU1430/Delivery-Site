import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, User as UserIcon } from "lucide-react";
import { Footer } from "@/components/layout/Footer";
import { OrderHistoryList } from "@/components/orders/OrderHistoryList";
import {
  ORDER_HISTORY_SELECT,
  ORDER_PRODUCT_SELECT,
  collectOrderProductIds,
  toProductMap,
  type OrderProductMap,
} from "@/lib/orders";
import { createClient } from "@/lib/supabase/server";
import { formatPrice } from "@/lib/utils/format";
import type { Order, Product } from "@/types/database";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Your orders · Sirunalli",
  description:
    "View your Sirunalli order history, follow delivery status and reorder your favourite homemade products.",
};

const ACTIVE_STATUSES = new Set(["placed", "packed", "shipped"]);

export default async function OrdersPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: ordersData, error: ordersError } = await supabase
    .from("orders")
    .select(ORDER_HISTORY_SELECT)
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });

  const orders = (ordersData as Order[] | null) ?? [];
  const productIds = collectOrderProductIds(orders);

  let products: OrderProductMap = {};
  if (productIds.length > 0) {
    const { data: productData } = await supabase
      .from("products")
      .select(ORDER_PRODUCT_SELECT)
      .in("id", productIds);
    products = toProductMap((productData as Product[] | null) ?? []);
  }

  const activeOrders = orders.filter((order) =>
    ACTIVE_STATUSES.has(order.status.toLowerCase())
  ).length;
  const totalSpent = orders.reduce(
    (sum, order) =>
      order.status.toLowerCase() === "cancelled"
        ? sum
        : sum + Number(order.total || 0),
    0
  );

  return (
    <div className="min-h-screen flex flex-col bg-artisanal">
      <header className="sticky top-0 z-30 bg-background border-b border-border shadow-[0_1px_0_rgba(31,31,31,0.04)]">
        <div className="mx-auto max-w-3xl px-3 sm:px-4 py-3 flex items-center justify-between gap-2 sm:gap-4">
          <Link
            href="/products"
            className="font-serif text-2xl font-semibold text-foreground tracking-tight shrink-0"
          >
            Sirunalli
          </Link>

          <nav
            aria-label="Account links"
            className="flex items-center gap-0.5 sm:gap-2 min-w-0"
          >
            <Link
              href="/products"
              className="min-h-[44px] inline-flex items-center gap-1.5 px-1.5 sm:px-2 text-xs sm:text-sm font-medium text-muted hover:text-foreground transition-colors whitespace-nowrap"
            >
              <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Back to products</span>
            </Link>

            <Link
              href="/profile"
              aria-label="Your profile"
              className="min-h-[44px] min-w-[44px] sm:px-2 inline-flex items-center justify-center gap-1.5 text-sm font-medium text-muted hover:text-foreground transition-colors whitespace-nowrap"
            >
              <UserIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">Your profile</span>
            </Link>
          </nav>
        </div>
      </header>

      <main className="flex-1 mx-auto w-full max-w-3xl px-3 sm:px-4 py-5 sm:py-8">
        <div className="mb-6">
          <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-foreground">
            Your orders
          </h1>
          <p className="mt-1 text-sm leading-relaxed text-muted">
            Follow every order from our kitchen to your doorstep, and reorder
            your favourites in a tap.
          </p>
        </div>

        {ordersError ? (
          <div
            role="alert"
            className="bg-white border border-error/30 rounded-xl p-5 sm:p-6 text-sm text-error"
          >
            We couldn&apos;t load your orders right now. Please refresh the page
            or try again in a little while.
          </div>
        ) : (
          <>
            {orders.length > 0 && (
              <dl className="mb-5 grid grid-cols-3 gap-2.5 sm:gap-4">
                <div className="bg-white border border-border rounded-xl px-3 py-3 sm:px-5 sm:py-4">
                  <dt className="text-xs text-muted">Orders placed</dt>
                  <dd className="mt-1 font-serif text-base sm:text-2xl font-semibold text-foreground leading-tight">
                    {orders.length}
                  </dd>
                </div>
                <div className="bg-white border border-border rounded-xl px-3 py-3 sm:px-5 sm:py-4">
                  <dt className="text-xs text-muted">In progress</dt>
                  <dd className="mt-1 font-serif text-base sm:text-2xl font-semibold text-foreground leading-tight">
                    {activeOrders}
                  </dd>
                </div>
                <div className="bg-white border border-border rounded-xl px-3 py-3 sm:px-5 sm:py-4">
                  <dt className="text-xs text-muted">Total spent</dt>
                  <dd className="mt-1 font-serif text-base sm:text-2xl font-semibold text-foreground leading-tight break-words">
                    {formatPrice(totalSpent)}
                  </dd>
                </div>
              </dl>
            )}

            <OrderHistoryList orders={orders} products={products} />
          </>
        )}
      </main>

      <Footer />
    </div>
  );
}
