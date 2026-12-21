"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  LogOut,
  Package,
  Star,
  User as UserIcon,
} from "lucide-react";
import { indianMobileSchema } from "@/lib/validations/auth";
import {
  ORDER_HISTORY_SELECT,
  ORDER_PRODUCT_SELECT,
  collectOrderProductIds,
  toProductMap,
  type OrderProductMap,
} from "@/lib/orders";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Footer } from "@/components/layout/Footer";
import { OrderHistoryList } from "@/components/orders/OrderHistoryList";
import type { Order, Product } from "@/types/database";

const profileSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, "Enter your full name")
    .max(80, "Name is too long"),
  mobile: indianMobileSchema,
});

type ProfileFormInput = z.infer<typeof profileSchema>;

export default function ProfilePage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [loggingOut, setLoggingOut] = useState(false);
  const [email, setEmail] = useState("");
  const [orders, setOrders] = useState<Order[]>([]);
  const [products, setProducts] = useState<OrderProductMap>({});
  const [ordersError, setOrdersError] = useState("");
  const [formError, setFormError] = useState("");
  const [saveSuccess, setSaveSuccess] = useState("");

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<ProfileFormInput>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      fullName: "",
      mobile: "",
    },
  });

  useEffect(() => {
    let active = true;

    const loadProfileAndOrders = async () => {
      const { createClient } = await import("@/lib/supabase/client");
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        router.replace("/login");
        return;
      }

      const [profileRes, ordersRes] = await Promise.all([
        supabase
          .from("profiles")
          .select("full_name, email, mobile")
          .eq("id", user.id)
          .maybeSingle(),
        supabase
          .from("orders")
          .select(ORDER_HISTORY_SELECT)
          .eq("user_id", user.id)
          .order("created_at", { ascending: false }),
      ]);

      if (!active) return;

      const profile = profileRes.data;
      setEmail(profile?.email || user.email || "");

      const rawName =
        profile?.full_name ||
        (typeof user.user_metadata?.full_name === "string"
          ? user.user_metadata.full_name
          : "");
      const rawMobile = profile?.mobile
        ? profile.mobile.replace(/^\+91/, "")
        : "";

      reset({
        fullName: rawName,
        mobile: rawMobile,
      });

      if (ordersRes.error) {
        setOrdersError("Unable to load your orders right now.");
      } else {
        const loadedOrders = (ordersRes.data as Order[] | null) ?? [];
        setOrders(loadedOrders);

        // Product details power thumbnails, product links and "Buy again".
        const productIds = collectOrderProductIds(loadedOrders);
        if (productIds.length > 0) {
          const { data: productData } = await supabase
            .from("products")
            .select(ORDER_PRODUCT_SELECT)
            .in("id", productIds);

          if (!active) return;
          setProducts(toProductMap((productData as Product[] | null) ?? []));
        }
      }

      if (!active) return;
      setLoading(false);
    };

    loadProfileAndOrders();

    return () => {
      active = false;
    };
  }, [reset, router]);

  const onSubmit = async (values: ProfileFormInput) => {
    setFormError("");
    setSaveSuccess("");

    const { createClient } = await import("@/lib/supabase/client");
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      router.replace("/login");
      return;
    }

    const { error } = await supabase
      .from("profiles")
      .update({
        full_name: values.fullName,
        mobile: `+91${values.mobile}`,
      })
      .eq("id", user.id);

    if (error) {
      if (error.code === "23505") {
        setFormError("This mobile number is already registered");
      } else {
        setFormError("Unable to update your profile. Please try again.");
      }
      return;
    }

    reset({
      fullName: values.fullName,
      mobile: values.mobile,
    });
    setSaveSuccess("Profile updated.");
  };

  const handleLogout = async () => {
    setLoggingOut(true);
    const { createClient } = await import("@/lib/supabase/client");
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  };

  return (
    <div className="min-h-screen flex flex-col bg-artisanal">
      <header className="sticky top-0 z-30 bg-background border-b border-border shadow-[0_1px_0_rgba(31,31,31,0.04)]">
        <div className="mx-auto max-w-5xl px-3 sm:px-4 py-3 flex items-center justify-between gap-2 sm:gap-4">
          <Link
            href="/products"
            className="font-serif text-2xl font-semibold text-foreground tracking-tight shrink-0"
          >
            Sirunalli
          </Link>

          <Link
            href="/products"
            className="min-h-[44px] inline-flex items-center gap-1.5 px-2 text-sm font-medium text-muted hover:text-foreground transition-colors"
          >
            <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Back to products</span>
          </Link>
        </div>
      </header>

      <main className="flex-1 mx-auto w-full max-w-5xl px-3 sm:px-4 py-5 sm:py-8">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
          <div>
            <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-foreground">
              Your profile
            </h1>
            <p className="mt-1 text-sm text-muted">
              Manage your account details and view past orders.
            </p>
          </div>

          <Button
            type="button"
            variant="outline"
            onClick={handleLogout}
            loading={loggingOut}
            className="shrink-0"
          >
            <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Log out</span>
          </Button>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-5 bg-white border border-border rounded-xl p-5 sm:p-6 animate-pulse space-y-4">
              <div className="h-6 w-36 bg-border/60 rounded" />
              <div className="h-11 w-full bg-border/40 rounded-xl" />
              <div className="h-11 w-full bg-border/40 rounded-xl" />
              <div className="h-11 w-full bg-border/40 rounded-xl" />
            </div>
            <div className="lg:col-span-7 bg-white border border-border rounded-xl p-5 sm:p-6 animate-pulse space-y-4">
              <div className="h-6 w-32 bg-border/60 rounded" />
              <div className="h-28 w-full bg-border/40 rounded-xl" />
              <div className="h-28 w-full bg-border/40 rounded-xl" />
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Account Details Card */}
            <section
              aria-labelledby="account-details-heading"
              className="lg:col-span-5 bg-white border border-border rounded-xl p-5 sm:p-6"
            >
              <div className="flex items-center gap-2.5 mb-5">
                <span className="h-9 w-9 rounded-xl bg-background border border-border flex items-center justify-center text-accent shrink-0">
                  <UserIcon className="h-4 w-4" aria-hidden="true" />
                </span>
                <h2
                  id="account-details-heading"
                  className="font-serif text-xl font-semibold text-foreground"
                >
                  Account details
                </h2>
              </div>

              {formError && (
                <div
                  role="alert"
                  className="mb-4 rounded-xl border border-error/30 bg-error/10 px-4 py-3 text-sm text-error"
                >
                  {formError}
                </div>
              )}

              {saveSuccess && (
                <div
                  role="status"
                  className="mb-4 rounded-xl border border-success/30 bg-success/10 px-4 py-3 text-sm text-success flex items-center gap-2"
                >
                  <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{saveSuccess}</span>
                </div>
              )}

              <form
                onSubmit={handleSubmit(onSubmit)}
                className="space-y-4"
                noValidate
              >
                <div>
                  <label
                    htmlFor="profile-email"
                    className="block text-sm font-medium text-foreground mb-1.5"
                  >
                    Email address
                  </label>
                  <input
                    id="profile-email"
                    type="email"
                    value={email}
                    readOnly
                    disabled
                    className="w-full min-h-[44px] rounded-xl bg-background/70 border border-border px-3.5 py-2.5 text-base text-muted cursor-not-allowed truncate"
                  />
                </div>

                <Input
                  label="Full name"
                  type="text"
                  autoComplete="name"
                  placeholder="Your full name"
                  error={errors.fullName?.message}
                  {...register("fullName", {
                    onChange: () => {
                      if (saveSuccess) setSaveSuccess("");
                      if (formError) setFormError("");
                    },
                  })}
                />

                <Input
                  label="Mobile number"
                  type="tel"
                  inputMode="numeric"
                  maxLength={10}
                  prefixText="+91"
                  placeholder="9876543210"
                  error={errors.mobile?.message}
                  {...register("mobile", {
                    onChange: () => {
                      if (saveSuccess) setSaveSuccess("");
                      if (formError) setFormError("");
                    },
                  })}
                />

                <Button
                  type="submit"
                  fullWidth
                  loading={isSubmitting}
                  disabled={!isDirty && !isSubmitting}
                >
                  Save changes
                </Button>
              </form>

              <div className="mt-5 border-t border-border pt-4">
                <Link
                  href="/feedback"
                  className="group flex min-h-[44px] items-center justify-between gap-2 rounded-xl border border-border bg-background px-4 py-3 text-sm font-medium text-foreground transition-colors hover:border-accent/50 hover:text-accent"
                >
                  <span className="inline-flex items-center gap-2">
                    <Star className="h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
                    <span>Share feedback</span>
                  </span>
                  <ArrowRight
                    className="h-4 w-4 shrink-0 text-muted transition-transform group-hover:translate-x-0.5 group-hover:text-accent"
                    aria-hidden="true"
                  />
                </Link>
                <p className="mt-2 text-xs leading-relaxed text-muted">
                  Tell us how your order went — every note helps our small
                  kitchen improve.
                </p>
              </div>
            </section>

            {/* Order History Section */}
            <section
              aria-labelledby="order-history-heading"
              className="lg:col-span-7 space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                <div className="flex items-center gap-2.5">
                  <span className="h-9 w-9 rounded-xl bg-white border border-border flex items-center justify-center text-accent shrink-0">
                    <Package className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <h2
                    id="order-history-heading"
                    className="font-serif text-xl font-semibold text-foreground"
                  >
                    Order history
                  </h2>
                </div>

                {orders.length > 0 && !ordersError && (
                  <div className="flex items-center gap-1 sm:gap-2">
                    <span className="text-sm text-muted">
                      {orders.length} {orders.length === 1 ? "order" : "orders"}
                    </span>
                    <Link
                      href="/orders"
                      className="min-h-[44px] inline-flex items-center gap-1 rounded-xl px-2 text-sm font-medium text-accent hover:text-accent-hover hover:underline"
                    >
                      <span>View all</span>
                      <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                    </Link>
                  </div>
                )}
              </div>

              {ordersError ? (
                <div
                  role="alert"
                  className="bg-white border border-error/30 rounded-xl p-5 text-sm text-error"
                >
                  {ordersError}
                </div>
              ) : (
                <OrderHistoryList
                  orders={orders}
                  products={products}
                  limit={3}
                  compact
                />
              )}
            </section>
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
}
