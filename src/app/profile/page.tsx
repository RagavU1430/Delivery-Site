"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  ArrowLeft,
  CheckCircle2,
  LogOut,
  MapPin,
  Package,
  ShoppingBag,
  User as UserIcon,
} from "lucide-react";
import { indianMobileSchema } from "@/lib/validations/auth";
import { formatPrice } from "@/lib/utils/format";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";

const profileSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, "Enter your full name")
    .max(80, "Name is too long"),
  mobile: indianMobileSchema,
});

type ProfileFormInput = z.infer<typeof profileSchema>;

interface OrderItemRow {
  id: string;
  product_id: string;
  product_name: string;
  unit_price: number;
  quantity: number;
}

interface OrderRow {
  id: string;
  created_at: string;
  status: string;
  payment_method: string;
  subtotal: number;
  delivery_fee: number;
  total: number;
  address_line: string;
  city: string;
  state: string;
  pincode: string;
  order_items: OrderItemRow[];
}

function formatOrderDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  } catch {
    return iso;
  }
}

function formatPaymentMethod(method: string): string {
  const map: Record<string, string> = {
    cod: "Cash on Delivery",
    upi: "UPI",
    card: "Card",
  };
  return map[method.toLowerCase()] ?? method.toUpperCase();
}

export default function ProfilePage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [loggingOut, setLoggingOut] = useState(false);
  const [email, setEmail] = useState("");
  const [orders, setOrders] = useState<OrderRow[]>([]);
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
          .select(
            "id, created_at, status, payment_method, subtotal, delivery_fee, total, address_line, city, state, pincode, order_items(id, product_id, product_name, unit_price, quantity)"
          )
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
        setOrders((ordersRes.data as OrderRow[]) ?? []);
      }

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
            </section>

            {/* Order History Section */}
            <section
              aria-labelledby="order-history-heading"
              className="lg:col-span-7 space-y-4"
            >
              <div className="flex items-center justify-between gap-2">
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
                {orders.length > 0 && (
                  <span className="text-sm text-muted">
                    {orders.length} {orders.length === 1 ? "order" : "orders"}
                  </span>
                )}
              </div>

              {ordersError ? (
                <div
                  role="alert"
                  className="bg-white border border-error/30 rounded-xl p-5 text-sm text-error"
                >
                  {ordersError}
                </div>
              ) : orders.length === 0 ? (
                <div className="bg-white border border-border rounded-xl p-8 text-center">
                  <div className="mx-auto mb-3 h-11 w-11 rounded-xl bg-background border border-border flex items-center justify-center text-muted">
                    <ShoppingBag className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <p className="text-base font-medium text-foreground">
                    No orders yet
                  </p>
                  <p className="mt-1 text-sm text-muted mb-5">
                    Explore our homemade essentials and place your first order.
                  </p>
                  <Link href="/products" className="inline-block">
                    <Button>Browse products</Button>
                  </Link>
                </div>
              ) : (
                <div className="space-y-4">
                  {orders.map((order) => (
                    <article
                      key={order.id}
                      className="bg-white border border-border rounded-xl p-4 sm:p-5 space-y-4"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2 pb-3 border-b border-border">
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-foreground">
                            Order #{order.id.slice(0, 8).toUpperCase()}
                          </p>
                          <p className="mt-0.5 text-xs text-muted">
                            {formatOrderDate(order.created_at)} ·{" "}
                            {formatPaymentMethod(order.payment_method)}
                          </p>
                        </div>

                        <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium capitalize bg-background border border-border text-foreground">
                          {order.status}
                        </span>
                      </div>

                      {order.order_items && order.order_items.length > 0 && (
                        <ul className="space-y-2 text-sm">
                          {order.order_items.map((item) => (
                            <li
                              key={item.id}
                              className="flex items-start justify-between gap-3"
                            >
                              <span className="text-foreground min-w-0 break-words">
                                {item.product_name}{" "}
                                <span className="text-muted">
                                  × {item.quantity}
                                </span>
                              </span>
                              <span className="text-foreground font-medium shrink-0">
                                {formatPrice(item.unit_price * item.quantity)}
                              </span>
                            </li>
                          ))}
                        </ul>
                      )}

                      <div className="pt-3 border-t border-border flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                        <div className="flex items-start gap-1.5 text-xs text-muted min-w-0">
                          <MapPin
                            className="h-3.5 w-3.5 shrink-0 mt-0.5"
                            aria-hidden="true"
                          />
                          <span className="break-words">
                            {order.address_line}, {order.city}, {order.state} –{" "}
                            {order.pincode}
                          </span>
                        </div>

                        <div className="flex items-baseline justify-between sm:justify-end gap-2 shrink-0">
                          <span className="text-xs text-muted">Total</span>
                          <span className="text-base font-semibold text-foreground">
                            {formatPrice(order.total)}
                          </span>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}
      </main>
    </div>
  );
}
