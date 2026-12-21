"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, CheckCircle2, Minus, Plus, Trash2, User } from "lucide-react";
import { useCart } from "@/lib/cart/use-cart";
import { cartItemKey } from "@/lib/cart/cart-storage";
import { formatPrice } from "@/lib/utils/format";
import {
  checkoutSchema,
  type CheckoutInput,
} from "@/lib/validations/checkout";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";

interface SignedInSummary {
  fullName: string;
  email: string;
  mobile: string;
}

export default function CartPage() {
  const {
    items,
    hydrated,
    totalCount,
    subtotal,
    deliveryFee,
    total,
    updateQuantity,
    removeItem,
    clearCart,
  } = useCart();

  const [formError, setFormError] = useState("");
  const [signedInUser, setSignedInUser] = useState<SignedInSummary | null>(null);
  const [placedOrder, setPlacedOrder] = useState<{
    orderId: string;
    total: number;
  } | null>(null);

  const [cardName, setCardName] = useState("");
  const [cardNumber, setCardNumber] = useState("");
  const [cardExpiry, setCardExpiry] = useState("");
  const [cardCvv, setCardCvv] = useState("");
  const [selectedBank, setSelectedBank] = useState("");
  const [paymentDetailError, setPaymentDetailError] = useState("");

  const {
    register,
    handleSubmit,
    setValue,
    getValues,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<CheckoutInput>({
    resolver: zodResolver(checkoutSchema),
    defaultValues: {
      paymentMethod: "upi",
    },
  });

  const handleFillTestAddress = () => {
    if (!getValues("fullName")) {
      setValue("fullName", "Ananya Krishnan", { shouldValidate: true });
    }
    if (!getValues("mobile")) {
      setValue("mobile", "9876543210", { shouldValidate: true });
    }
    setValue("addressLine", "12 Anna Salai, Teynampet", {
      shouldValidate: true,
    });
    setValue("city", "Chennai", { shouldValidate: true });
    setValue("state", "Tamil Nadu", { shouldValidate: true });
    setValue("pincode", "600018", { shouldValidate: true });
  };

  const paymentMethod = watch("paymentMethod");

  useEffect(() => {
    const loadUserAndProfile = async () => {
      try {
        const { createClient } = await import("@/lib/supabase/client");
        const supabase = createClient();
        const {
          data: { user },
        } = await supabase.auth.getUser();

        if (!user) return;

        const { data: profile } = await supabase
          .from("profiles")
          .select("full_name, mobile, email")
          .eq("id", user.id)
          .maybeSingle();

        const metaName =
          (user.user_metadata?.full_name as string | undefined) ||
          (user.user_metadata?.name as string | undefined) ||
          "";
        const metaMobile =
          (user.user_metadata?.mobile as string | undefined) ||
          (user.user_metadata?.phone as string | undefined) ||
          "";

        const resolvedName = profile?.full_name || metaName;
        const resolvedRawMobile = profile?.mobile || metaMobile;
        const resolvedMobile = resolvedRawMobile.replace(/^\+91/, "");
        const resolvedEmail = profile?.email || user.email || "";

        if (resolvedName) {
          setValue("fullName", resolvedName);
        }
        if (resolvedMobile) {
          setValue("mobile", resolvedMobile);
        }

        setSignedInUser({
          fullName: resolvedName,
          email: resolvedEmail,
          mobile: resolvedMobile ? `+91 ${resolvedMobile}` : "",
        });
      } catch {
        // Prefill is best-effort; checkout still works as a guest.
      }
    };

    loadUserAndProfile();
  }, [setValue]);

  const submitOrder = async (values: CheckoutInput): Promise<boolean> => {
    setFormError("");
    setPaymentDetailError("");
    if (items.length === 0) {
      setFormError("Your cart is empty.");
      return false;
    }

    if (
      values.paymentMethod === "credit_card" ||
      values.paymentMethod === "debit_card"
    ) {
      const digits = cardNumber.replace(/\D/g, "");
      if (cardName.trim().length < 2) {
        setPaymentDetailError("Enter the name on card.");
        return false;
      }
      if (digits.length < 13 || digits.length > 16) {
        setPaymentDetailError("Enter a valid card number.");
        return false;
      }
      if (!/^(0[1-9]|1[0-2])\/\d{2}$/.test(cardExpiry)) {
        setPaymentDetailError("Enter expiry in MM/YY format.");
        return false;
      }
      if (cardCvv.length < 3 || cardCvv.length > 4) {
        setPaymentDetailError("Enter a valid 3 or 4 digit CVV.");
        return false;
      }
    }

    if (values.paymentMethod === "net_banking" && !selectedBank) {
      setPaymentDetailError("Please select your bank.");
      return false;
    }

    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...values,
          items: items.map((item) => ({
            productId: item.productId,
            variantId: item.variantId ?? null,
            quantity: item.quantity,
          })),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setFormError(data.error || "Unable to place order");
        return false;
      }

      clearCart();
      window.sessionStorage.setItem("sirunalli-stock-changed", "1");
      setPlacedOrder({ orderId: data.orderId, total: data.total });
      return true;
    } catch {
      setFormError("Network error. Please try again.");
      return false;
    }
  };

  if (placedOrder) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-artisanal px-4 py-10">
        <div className="w-full max-w-[440px] bg-white border border-border rounded-xl p-6 sm:p-8 text-center">
          <CheckCircle2
            className="h-12 w-12 text-success mx-auto mb-4"
            aria-hidden="true"
          />
          <h1 className="font-serif text-2xl font-semibold text-foreground">
            Order placed
          </h1>
          <p className="mt-2 text-base text-muted">
            Thank you for ordering from Sirunalli.
          </p>
          <div className="mt-5 rounded-xl bg-background border border-border p-4 text-sm space-y-1">
            <p className="text-muted">
              Order ID:{" "}
              <span className="font-medium text-foreground">
                {placedOrder.orderId.slice(0, 8).toUpperCase()}
              </span>
            </p>
            <p className="text-muted">
              Total:{" "}
              <span className="font-semibold text-foreground">
                {formatPrice(placedOrder.total)}
              </span>
            </p>
          </div>
          <div className="mt-6 space-y-3">
            <Link href="/products" className="block">
              <Button fullWidth>Continue shopping</Button>
            </Link>
            <Link href="/orders" className="block">
              <Button variant="outline" fullWidth>
                View your orders
              </Button>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-artisanal">
      <header className="sticky top-0 z-30 bg-background border-b border-border shadow-[0_1px_0_rgba(31,31,31,0.04)]">
        <div className="mx-auto max-w-5xl px-3 sm:px-4 py-3 flex items-center justify-between gap-2 sm:gap-4">
          <Link
            href="/products"
            className="font-serif text-2xl font-semibold text-foreground tracking-tight"
          >
            Sirunalli
          </Link>

          <Link
            href="/products"
            className="min-h-[44px] inline-flex items-center gap-1.5 text-sm font-medium text-muted hover:text-foreground whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Back to products</span>
          </Link>
        </div>
      </header>

      <main className="flex-1 mx-auto w-full max-w-5xl px-3 sm:px-4 py-5 sm:py-8">
        <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-foreground mb-6">
          Cart &amp; billing{hydrated && totalCount > 0 ? ` (${totalCount})` : ""}
        </h1>

        {!hydrated ? (
          <div className="py-12 text-center text-base text-muted">
            Loading cart...
          </div>
        ) : items.length === 0 ? (
          <div className="bg-white border border-border rounded-xl p-8 text-center max-w-md mx-auto">
            <p className="text-base text-muted mb-6">Your cart is empty</p>
            <Link href="/products">
              <Button fullWidth>Browse products</Button>
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
            <div className="lg:col-span-2 space-y-6">
              {/* Cart items */}
              <section aria-label="Cart items" className="space-y-3">
                {items.map((item) => {
                  const lineKey = cartItemKey(item);
                  const itemLabel = item.variantLabel
                    ? `${item.name} (${item.variantLabel})`
                    : item.name;

                  return (
                    <div
                      key={lineKey}
                      className="bg-white border border-border rounded-xl p-3 sm:p-4 flex items-center gap-3 sm:gap-4"
                    >
                      <img
                        src={item.image_url}
                        alt={item.name}
                        className="h-16 w-16 sm:h-20 sm:w-20 rounded-xl object-cover bg-background shrink-0 border border-border"
                      />

                      <div className="flex-1 min-w-0">
                        <h2 className="text-base font-medium text-foreground truncate">
                          {item.name}
                        </h2>
                        {item.variantLabel && (
                          <p className="mt-0.5 text-xs font-medium text-muted truncate">
                            {item.variantLabel}
                          </p>
                        )}
                        <p className="mt-1 text-base font-semibold text-foreground">
                          {formatPrice(item.price)}
                        </p>

                        <div className="mt-2 flex items-center justify-between gap-2">
                          <div className="inline-flex items-center border border-border rounded-xl bg-background">
                            <button
                              type="button"
                              aria-label={`Decrease quantity of ${itemLabel}`}
                              onClick={() =>
                                updateQuantity(lineKey, item.quantity - 1)
                              }
                              className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center text-foreground hover:bg-border/40 rounded-l-xl"
                            >
                              <Minus className="h-4 w-4" aria-hidden="true" />
                            </button>
                            <span className="px-2 text-sm font-medium text-foreground min-w-[28px] text-center">
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              aria-label={`Increase quantity of ${itemLabel}`}
                              disabled={item.quantity >= item.stock}
                              onClick={() =>
                                updateQuantity(lineKey, item.quantity + 1)
                              }
                              className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center text-foreground hover:bg-border/40 rounded-r-xl disabled:opacity-40"
                            >
                              <Plus className="h-4 w-4" aria-hidden="true" />
                            </button>
                          </div>

                          <button
                            type="button"
                            aria-label={`Remove ${itemLabel}`}
                            onClick={() => removeItem(lineKey)}
                            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl text-muted hover:text-error transition-colors"
                          >
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </section>

              {/* Billing & Delivery */}
              <section
                aria-label="Billing and delivery"
                className="bg-white border border-border rounded-xl p-4 sm:p-6 space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-border">
                  <h2 className="font-serif text-xl font-semibold text-foreground">
                    Billing &amp; delivery
                  </h2>

                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={handleFillTestAddress}
                      className="min-h-[44px] px-3 rounded-xl border border-border bg-background text-xs font-medium text-foreground hover:bg-border/40 transition-colors"
                    >
                      Fill test address
                    </button>

                    {!signedInUser && (
                      <Link
                        href="/login"
                        className="min-h-[44px] inline-flex items-center text-sm font-medium text-accent hover:underline"
                      >
                        Log in to pre-fill
                      </Link>
                    )}
                  </div>
                </div>

                {signedInUser && (
                  <div className="rounded-xl bg-background border border-border px-3.5 py-3 flex items-start gap-3 text-sm">
                    <User
                      className="h-4 w-4 text-accent mt-0.5 shrink-0"
                      aria-hidden="true"
                    />
                    <div className="min-w-0">
                      <p className="font-medium text-foreground truncate">
                        {signedInUser.fullName || "Signed-in customer"}
                      </p>
                      <p className="text-muted truncate">
                        {[signedInUser.email, signedInUser.mobile]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                    </div>
                  </div>
                )}

                <form
                  id="checkout-form"
                  onSubmit={handleSubmit(submitOrder)}
                  className="space-y-4"
                  noValidate
                >
                  {formError && (
                    <div
                      role="alert"
                      className="rounded-xl border border-error/30 bg-error/10 px-4 py-3 text-sm text-error"
                    >
                      {formError}
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <Input
                      label="Full name"
                      type="text"
                      autoComplete="name"
                      placeholder="Ananya Krishnan"
                      error={errors.fullName?.message}
                      {...register("fullName")}
                    />

                    <Input
                      label="Mobile number"
                      type="tel"
                      inputMode="numeric"
                      maxLength={10}
                      prefixText="+91"
                      placeholder="9876543210"
                      error={errors.mobile?.message}
                      {...register("mobile")}
                    />
                  </div>

                  <Input
                    label="Address"
                    type="text"
                    autoComplete="street-address"
                    placeholder="House no, street, landmark"
                    error={errors.addressLine?.message}
                    {...register("addressLine")}
                  />

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <Input
                      label="City"
                      type="text"
                      autoComplete="address-level2"
                      placeholder="Chennai"
                      error={errors.city?.message}
                      {...register("city")}
                    />

                    <Input
                      label="State"
                      type="text"
                      autoComplete="address-level1"
                      placeholder="Tamil Nadu"
                      error={errors.state?.message}
                      {...register("state")}
                    />

                    <Input
                      label="Pincode"
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      autoComplete="postal-code"
                      placeholder="600001"
                      error={errors.pincode?.message}
                      {...register("pincode")}
                    />
                  </div>

                  <div className="pt-2 space-y-4">
                    <div>
                      <p className="text-sm font-medium text-foreground mb-2">
                        Payment method
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {[
                          { value: "upi", label: "UPI" },
                          { value: "credit_card", label: "Credit Card" },
                          { value: "debit_card", label: "Debit Card" },
                          { value: "net_banking", label: "Net Banking" },
                        ].map((option) => (
                          <label
                            key={option.value}
                            className={`flex items-center gap-3 min-h-[44px] px-4 rounded-xl border cursor-pointer transition-colors ${
                              paymentMethod === option.value
                                ? "border-accent bg-background"
                                : "border-border bg-white"
                            }`}
                          >
                            <input
                              type="radio"
                              value={option.value}
                              {...register("paymentMethod")}
                              onChange={() => {
                                setValue(
                                  "paymentMethod",
                                  option.value as CheckoutInput["paymentMethod"]
                                );
                                setPaymentDetailError("");
                              }}
                              className="h-4 w-4 accent-[#B5573A]"
                            />
                            <span className="text-base text-foreground">
                              {option.label}
                            </span>
                          </label>
                        ))}
                      </div>
                    </div>

                    {(paymentMethod === "credit_card" ||
                      paymentMethod === "debit_card") && (
                      <div className="rounded-xl border border-border bg-background/60 p-4 space-y-3">
                        <p className="text-xs text-muted">
                          {paymentMethod === "credit_card"
                            ? "Credit card"
                            : "Debit card"}{" "}
                          details (validated locally — never stored on our servers)
                        </p>
                        <Input
                          label="Name on card"
                          type="text"
                          autoComplete="cc-name"
                          placeholder="Ragav U"
                          value={cardName}
                          onChange={(e) => {
                            setCardName(e.target.value);
                            setPaymentDetailError("");
                          }}
                        />
                        <Input
                          label="Card number"
                          type="text"
                          inputMode="numeric"
                          autoComplete="cc-number"
                          maxLength={19}
                          placeholder="1234 5678 9012 3456"
                          value={cardNumber}
                          onChange={(e) => {
                            const digits = e.target.value
                              .replace(/\D/g, "")
                              .slice(0, 16);
                            const formatted = digits.replace(
                              /(\d{4})(?=\d)/g,
                              "$1 "
                            );
                            setCardNumber(formatted);
                            setPaymentDetailError("");
                          }}
                        />
                        <div className="grid grid-cols-2 gap-3">
                          <Input
                            label="Expiry (MM/YY)"
                            type="text"
                            inputMode="numeric"
                            autoComplete="cc-exp"
                            maxLength={5}
                            placeholder="08/28"
                            value={cardExpiry}
                            onChange={(e) => {
                              const digits = e.target.value
                                .replace(/\D/g, "")
                                .slice(0, 4);
                              const formatted =
                                digits.length > 2
                                  ? `${digits.slice(0, 2)}/${digits.slice(2)}`
                                  : digits;
                              setCardExpiry(formatted);
                              setPaymentDetailError("");
                            }}
                          />
                          <Input
                            label="CVV"
                            type="password"
                            inputMode="numeric"
                            autoComplete="cc-csc"
                            maxLength={4}
                            placeholder="123"
                            value={cardCvv}
                            onChange={(e) => {
                              setCardCvv(
                                e.target.value.replace(/\D/g, "").slice(0, 4)
                              );
                              setPaymentDetailError("");
                            }}
                          />
                        </div>
                      </div>
                    )}

                    {paymentMethod === "net_banking" && (
                      <div className="rounded-xl border border-border bg-background/60 p-4">
                        <label
                          htmlFor="bank-select"
                          className="block text-sm font-medium text-foreground mb-1.5"
                        >
                          Select your bank
                        </label>
                        <select
                          id="bank-select"
                          value={selectedBank}
                          onChange={(e) => {
                            setSelectedBank(e.target.value);
                            setPaymentDetailError("");
                          }}
                          className="w-full min-h-[44px] rounded-xl bg-white border border-border px-3.5 text-base text-foreground focus:border-accent focus:outline-none"
                        >
                          <option value="">Choose a bank</option>
                          <option value="sbi">State Bank of India (SBI)</option>
                          <option value="hdfc">HDFC Bank</option>
                          <option value="icici">ICICI Bank</option>
                          <option value="axis">Axis Bank</option>
                          <option value="indian">Indian Bank</option>
                          <option value="canara">Canara Bank</option>
                        </select>
                      </div>
                    )}

                    {paymentDetailError && (
                      <p role="alert" className="text-sm text-error">
                        {paymentDetailError}
                      </p>
                    )}
                  </div>
                </form>
              </section>
            </div>

            {/* Order Summary + Slide to Order */}
            <aside className="bg-white border border-border rounded-xl p-5 sm:p-6 space-y-4 lg:sticky lg:top-20">
              <h2 className="font-serif text-xl font-semibold text-foreground">
                Order summary
              </h2>

              <div className="space-y-2 border-b border-border pb-4 text-sm">
                {items.map((item) => (
                  <div
                    key={cartItemKey(item)}
                    className="flex items-center justify-between gap-2"
                  >
                    <span className="text-muted truncate">
                      {item.name}
                      {item.variantLabel ? ` (${item.variantLabel})` : ""} ×{" "}
                      {item.quantity}
                    </span>
                    <span className="font-medium text-foreground shrink-0">
                      {formatPrice(item.price * item.quantity)}
                    </span>
                  </div>
                ))}
              </div>

              <div className="space-y-2.5 text-base border-b border-border pb-4">
                <div className="flex items-center justify-between">
                  <span className="text-muted">Subtotal</span>
                  <span className="font-medium text-foreground">
                    {formatPrice(subtotal)}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-muted">Delivery</span>
                  <span className="font-medium text-foreground">
                    {deliveryFee === 0 ? "Free" : formatPrice(deliveryFee)}
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-between text-lg font-semibold text-foreground">
                <span>Total</span>
                <span>{formatPrice(total)}</span>
              </div>

              {deliveryFee > 0 && (
                <p className="text-xs text-muted">
                  Free delivery on orders ₹499 and above.
                </p>
              )}

              <div className="pt-1">
                <Button
                  type="submit"
                  form="checkout-form"
                  fullWidth
                  loading={isSubmitting}
                >
                  Place order · {formatPrice(total)}
                </Button>
              </div>
            </aside>
          </div>
        )}
      </main>
    </div>
  );
}
