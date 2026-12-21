"use client";

import { useCallback, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  ChevronRight,
  Clock,
  Leaf,
  Minus,
  Plus,
  ShoppingBag,
  Truck,
  User as UserIcon,
} from "lucide-react";
import { useCart } from "@/lib/cart/use-cart";
import { formatPrice } from "@/lib/utils/format";
import type { Product, ProductDetail, ProductVariant } from "@/types/database";
import { Footer } from "@/components/layout/Footer";
import { Button } from "@/components/ui/Button";
import { ProductCard } from "./ProductCard";

const DEFAULT_DELIVERY_ESTIMATE =
  "Dispatched in 2–3 days · Delivered in 3–7 days across India";

interface ProductDetailViewProps {
  product: ProductDetail;
  related: Product[];
  isLoggedIn: boolean;
}

function pickDefaultVariant(variants: ProductVariant[]): ProductVariant | null {
  if (variants.length === 0) return null;
  const flaggedDefault = variants.find((variant) => variant.is_default);
  if (flaggedDefault) return flaggedDefault;
  return [...variants].sort((a, b) => a.sort_order - b.sort_order)[0] ?? null;
}

function parseIngredients(raw: string | undefined): string[] {
  if (!raw) return [];
  return raw
    .split(",")
    .map((part) => part.trim().replace(/[.;]+$/, "").trim())
    .filter(Boolean);
}

export function ProductDetailView({
  product,
  related,
  isLoggedIn,
}: ProductDetailViewProps) {
  const { totalCount, addItem } = useCart();

  const variants = product.variants ?? [];
  const defaultVariant = pickDefaultVariant(variants);

  const [selectedVariantId, setSelectedVariantId] = useState<string | null>(
    defaultVariant?.id ?? null
  );
  const [quantity, setQuantity] = useState(1);
  const [justAdded, setJustAdded] = useState(false);

  const selectedVariant =
    (selectedVariantId
      ? variants.find((variant) => variant.id === selectedVariantId)
      : null) ?? defaultVariant;

  const activeVariantId = selectedVariant ? selectedVariant.id : null;
  const activeVariantLabel = selectedVariant ? selectedVariant.label : null;
  const unitPrice = selectedVariant ? selectedVariant.price : product.price;
  const unitStock = Math.max(
    0,
    selectedVariant ? selectedVariant.stock : product.stock
  );
  const isOutOfStock = unitStock <= 0;
  const maxQuantity = Math.max(1, unitStock);
  const effectiveQuantity = isOutOfStock
    ? 1
    : Math.min(Math.max(1, quantity), maxQuantity);

  const stockStatus = isOutOfStock
    ? { label: "Out of stock", dotClass: "bg-error", textClass: "text-error" }
    : unitStock <= 5
      ? {
          label: `Only ${unitStock} left`,
          dotClass: "bg-accent",
          textClass: "text-accent",
        }
      : {
          label: "In stock",
          dotClass: "bg-success",
          textClass: "text-success",
        };

  const description = product.description?.trim() ?? "";
  const makerStory = product.maker_story?.trim() ?? "";
  const ingredients = parseIngredients(product.ingredients);
  const shelfLife = product.shelf_life?.trim() ?? "";
  const deliveryEstimate =
    product.delivery_estimate?.trim() || DEFAULT_DELIVERY_ESTIMATE;
  const hasIngredients = ingredients.length > 0;
  const hasShelfLife = shelfLife.length > 0;
  const cartBadge = totalCount > 99 ? "99+" : String(totalCount);

  const handleSelectVariant = (variantId: string) => {
    if (variantId === activeVariantId) return;
    setSelectedVariantId(variantId);
    setQuantity(1);
    setJustAdded(false);
  };

  const handleDecreaseQuantity = () => {
    setQuantity(Math.max(1, effectiveQuantity - 1));
  };

  const handleIncreaseQuantity = () => {
    setQuantity(Math.min(maxQuantity, effectiveQuantity + 1));
  };

  const handleAddToCart = () => {
    if (isOutOfStock) return;
    for (let i = 0; i < effectiveQuantity; i += 1) {
      addItem(product, {
        variantId: activeVariantId,
        variantLabel: activeVariantLabel,
        price: unitPrice,
        stock: unitStock,
      });
    }
    setJustAdded(true);
  };

  const handleRelatedAdd = useCallback(
    (relatedProduct: Product) => {
      addItem(relatedProduct);
    },
    [addItem]
  );

  return (
    <div className="min-h-screen flex flex-col bg-artisanal">
      <header className="sticky top-0 z-30 bg-background border-b border-border shadow-[0_1px_0_rgba(31,31,31,0.04)]">
        <div className="mx-auto max-w-6xl px-3 sm:px-4 py-3 flex items-center justify-between gap-2 sm:gap-4">
          <div className="flex items-center gap-1 sm:gap-2 min-w-0">
            <Link
              href="/products"
              className="font-serif text-2xl font-semibold text-foreground tracking-tight shrink-0"
            >
              Sirunalli
            </Link>

            <Link
              href="/products"
              aria-label="Back to products"
              className="min-h-[44px] min-w-[44px] sm:min-w-0 sm:px-2 inline-flex items-center justify-center sm:justify-start gap-1.5 text-sm font-medium text-muted hover:text-foreground transition-colors shrink-0"
            >
              <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="sm:hidden">Back</span>
              <span className="hidden sm:inline">Back to products</span>
            </Link>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <Link
              href="/cart"
              aria-label={`Cart with ${totalCount} ${totalCount === 1 ? "item" : "items"}`}
              className="relative min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl text-foreground hover:bg-border/40 transition-colors"
            >
              <ShoppingBag className="h-5 w-5" aria-hidden="true" />
              {totalCount > 0 && (
                <span
                  aria-hidden="true"
                  className="absolute top-1.5 right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-accent text-white text-[11px] font-semibold flex items-center justify-center"
                >
                  {cartBadge}
                </span>
              )}
            </Link>

            {isLoggedIn ? (
              <Link
                href="/profile"
                aria-label="Your profile"
                title="Profile"
                className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl text-foreground hover:bg-border/40 transition-colors"
              >
                <UserIcon className="h-5 w-5" aria-hidden="true" />
              </Link>
            ) : (
              <Link
                href="/login"
                aria-label="Log in"
                title="Log in"
                className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl text-foreground hover:bg-border/40 transition-colors"
              >
                <UserIcon className="h-5 w-5" aria-hidden="true" />
              </Link>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1 mx-auto w-full max-w-6xl px-3 sm:px-4 py-3 sm:py-6">
        <nav aria-label="Breadcrumb" className="mb-3 sm:mb-4">
          <ol className="flex flex-wrap items-center gap-x-1 text-sm text-muted">
            <li>
              <Link
                href="/products"
                className="min-h-[44px] inline-flex items-center px-1 -ml-1 rounded-lg hover:text-foreground transition-colors"
              >
                Products
              </Link>
            </li>
            {product.category && (
              <>
                <li aria-hidden="true">
                  <ChevronRight className="h-3.5 w-3.5 shrink-0" />
                </li>
                <li>
                  <Link
                    href="/products"
                    className="min-h-[44px] inline-flex items-center px-1 rounded-lg hover:text-foreground transition-colors"
                  >
                    {product.category.name}
                  </Link>
                </li>
              </>
            )}
            <li aria-hidden="true">
              <ChevronRight className="h-3.5 w-3.5 shrink-0" />
            </li>
            <li aria-current="page" className="min-w-0 max-w-full">
              <span className="block truncate px-1 font-medium text-foreground">
                {product.name}
              </span>
            </li>
          </ol>
        </nav>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 lg:gap-8 items-start">
          {/* Product image */}
          <div className="lg:col-span-5 bg-white border border-border rounded-xl overflow-hidden">
            <div className="aspect-square w-full bg-background overflow-hidden">
              <img
                src={product.image_url}
                alt={product.name}
                width={800}
                height={800}
                decoding="async"
                draggable={false}
                className="h-full w-full object-cover"
              />
            </div>
          </div>

          {/* Buy box */}
          <section
            aria-labelledby="product-title"
            className="lg:col-span-7 bg-white border border-border rounded-xl p-4 sm:p-6 space-y-5"
          >
            <div>
              {product.category && (
                <p className="text-xs font-semibold uppercase tracking-wider text-accent">
                  {product.category.name}
                </p>
              )}
              <h1
                id="product-title"
                className="mt-1 font-serif text-2xl sm:text-3xl font-semibold text-foreground leading-tight break-words"
              >
                {product.name}
              </h1>
              {description && (
                <p className="mt-2 text-sm sm:text-base text-muted leading-relaxed">
                  {description}
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
              <p
                aria-live="polite"
                className="font-serif text-3xl font-semibold text-foreground"
              >
                {formatPrice(unitPrice)}
              </p>
              <p
                className={`inline-flex items-center gap-1.5 text-sm font-medium ${stockStatus.textClass}`}
              >
                <span
                  aria-hidden="true"
                  className={`h-2 w-2 rounded-full ${stockStatus.dotClass}`}
                />
                <span>{stockStatus.label}</span>
              </p>
            </div>

            {variants.length > 0 && (
              <fieldset>
                <legend className="text-sm font-medium text-foreground mb-2">
                  Pack size
                </legend>
                <div className="flex flex-wrap gap-2">
                  {variants.map((variant) => {
                    const inputId = `variant-option-${variant.id}`;
                    const isSelected = variant.id === activeVariantId;
                    const variantOutOfStock = variant.stock <= 0;

                    return (
                      <div key={variant.id} className="relative">
                        <input
                          type="radio"
                          id={inputId}
                          name="pack-variant"
                          value={variant.id}
                          checked={isSelected}
                          onChange={() => handleSelectVariant(variant.id)}
                          className="peer sr-only"
                        />
                        <label
                          htmlFor={inputId}
                          className={`min-h-[44px] max-w-full inline-flex cursor-pointer select-none items-center rounded-xl border px-4 py-2 transition-colors peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent peer-checked:border-accent peer-checked:bg-background ${
                            isSelected
                              ? "border-accent bg-background"
                              : "border-border bg-white hover:bg-background"
                          } ${variantOutOfStock ? "opacity-70" : ""}`}
                        >
                          <span className="flex min-w-0 flex-col items-start leading-tight">
                            <span className="max-w-full break-words text-sm font-medium text-foreground">
                              {variant.label}
                            </span>
                            <span className="mt-0.5 text-xs text-muted">
                              {formatPrice(variant.price)}
                              {variantOutOfStock ? " · Out of stock" : ""}
                            </span>
                          </span>
                        </label>
                      </div>
                    );
                  })}
                </div>
              </fieldset>
            )}

            <div className="flex flex-wrap items-center gap-3">
              <span
                id="quantity-label"
                className="text-sm font-medium text-foreground"
              >
                Quantity
              </span>
              <div
                role="group"
                aria-labelledby="quantity-label"
                className="inline-flex items-center rounded-xl border border-border bg-white"
              >
                <button
                  type="button"
                  aria-label="Decrease quantity"
                  onClick={handleDecreaseQuantity}
                  disabled={isOutOfStock || effectiveQuantity <= 1}
                  className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-l-xl text-foreground hover:bg-border/40 disabled:opacity-40 disabled:hover:bg-transparent transition-colors"
                >
                  <Minus className="h-4 w-4" aria-hidden="true" />
                </button>
                <span
                  aria-live="polite"
                  className="min-w-[32px] px-1 text-center text-base font-medium text-foreground"
                >
                  {effectiveQuantity}
                </span>
                <button
                  type="button"
                  aria-label="Increase quantity"
                  onClick={handleIncreaseQuantity}
                  disabled={isOutOfStock || effectiveQuantity >= maxQuantity}
                  className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-r-xl text-foreground hover:bg-border/40 disabled:opacity-40 disabled:hover:bg-transparent transition-colors"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
              {!isOutOfStock && unitStock <= 5 && (
                <span className="text-xs text-muted">
                  Max {unitStock} per order
                </span>
              )}
            </div>

            <div className="space-y-3">
              <Button
                type="button"
                fullWidth
                disabled={isOutOfStock}
                onClick={handleAddToCart}
                className="min-h-[48px]"
              >
                <ShoppingBag className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{isOutOfStock ? "Out of stock" : "Add to cart"}</span>
              </Button>

              <div aria-live="polite">
                {justAdded && (
                  <p className="flex flex-wrap items-center gap-x-2 text-sm text-success">
                    <CheckCircle2
                      className="h-4 w-4 shrink-0"
                      aria-hidden="true"
                    />
                    <span>Added to cart.</span>
                    <Link
                      href="/cart"
                      className="min-h-[44px] inline-flex items-center font-medium text-accent underline underline-offset-2 hover:text-accent-hover"
                    >
                      View cart
                    </Link>
                  </p>
                )}
              </div>
            </div>
          </section>
        </div>

        {/* Product details */}
        <section aria-labelledby="product-details-heading" className="mt-6 sm:mt-8">
          <h2
            id="product-details-heading"
            className="font-serif text-xl sm:text-2xl font-semibold text-foreground mb-3 sm:mb-4"
          >
            Good to know
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4">
            {makerStory && (
              <article className="md:col-span-2 bg-white border border-border rounded-xl p-4 sm:p-6">
                <div className="flex items-center gap-2.5 mb-3">
                  <span className="h-9 w-9 rounded-xl bg-background border border-border flex items-center justify-center text-accent shrink-0">
                    <BookOpen className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <h3 className="font-serif text-lg sm:text-xl font-semibold text-foreground">
                    The maker&apos;s story
                  </h3>
                </div>
                <p className="text-sm sm:text-base text-foreground/90 leading-relaxed whitespace-pre-line break-words">
                  {makerStory}
                </p>
              </article>
            )}

            {hasIngredients && (
              <article
                className={`bg-white border border-border rounded-xl p-4 sm:p-6 ${
                  hasShelfLife ? "" : "md:col-span-2"
                }`}
              >
                <div className="flex items-center gap-2.5 mb-3">
                  <span className="h-9 w-9 rounded-xl bg-background border border-border flex items-center justify-center text-accent shrink-0">
                    <Leaf className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <h3 className="font-serif text-lg sm:text-xl font-semibold text-foreground">
                    Ingredients
                  </h3>
                </div>
                <ul className="flex flex-wrap gap-2">
                  {ingredients.map((ingredient, index) => (
                    <li
                      key={`${ingredient}-${index}`}
                      className="inline-flex max-w-full items-center break-words rounded-full border border-border bg-background px-3 py-1 text-sm text-foreground"
                    >
                      {ingredient}
                    </li>
                  ))}
                </ul>
              </article>
            )}

            {hasShelfLife && (
              <article
                className={`bg-white border border-border rounded-xl p-4 sm:p-6 ${
                  hasIngredients ? "" : "md:col-span-2"
                }`}
              >
                <div className="flex items-center gap-2.5 mb-3">
                  <span className="h-9 w-9 rounded-xl bg-background border border-border flex items-center justify-center text-accent shrink-0">
                    <Clock className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <h3 className="font-serif text-lg sm:text-xl font-semibold text-foreground">
                    Shelf life
                  </h3>
                </div>
                <p className="text-sm sm:text-base text-foreground/90 leading-relaxed whitespace-pre-line break-words">
                  {shelfLife}
                </p>
              </article>
            )}

            <article className="md:col-span-2 bg-white border border-border rounded-xl p-4 sm:p-6">
              <div className="flex items-center gap-2.5 mb-3">
                <span className="h-9 w-9 rounded-xl bg-background border border-border flex items-center justify-center text-accent shrink-0">
                  <Truck className="h-4 w-4" aria-hidden="true" />
                </span>
                <h3 className="font-serif text-lg sm:text-xl font-semibold text-foreground">
                  Delivery estimate
                </h3>
              </div>
              <p className="text-sm sm:text-base text-foreground/90 leading-relaxed whitespace-pre-line break-words">
                {deliveryEstimate}
              </p>
            </article>
          </div>
        </section>

        {/* Related products */}
        {related.length > 0 && (
          <section aria-labelledby="related-heading" className="mt-8 sm:mt-10">
            <div className="flex items-center justify-between gap-3 mb-3 sm:mb-4">
              <h2
                id="related-heading"
                className="font-serif text-xl sm:text-2xl font-semibold text-foreground"
              >
                You may also like
              </h2>
              <Link
                href="/products"
                className="min-h-[44px] inline-flex items-center text-sm font-medium text-accent hover:underline shrink-0"
              >
                View all
              </Link>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2.5 sm:gap-4">
              {related.map((relatedProduct) => (
                <ProductCard
                  key={relatedProduct.id}
                  product={relatedProduct}
                  onAdd={handleRelatedAdd}
                />
              ))}
            </div>
          </section>
        )}
      </main>

      <Footer />
    </div>
  );
}
