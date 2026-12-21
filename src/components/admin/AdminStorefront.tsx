"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Leaf,
  Megaphone,
  RefreshCw,
  X,
} from "lucide-react";
import type { StorefrontSettings } from "@/types/database";
import { formatPrice } from "@/lib/utils/format";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";

const MAX_FEATURED = 8;
const DEFAULT_PRODUCT_IMAGE = "/images/products/avakaya-mango-pickle.svg";

interface StorefrontProductOption {
  id: string;
  name: string;
  price: number;
  image_url: string;
  stock: number;
}

function getErrorMessage(payload: unknown): string {
  if (payload && typeof payload === "object") {
    const error = (payload as { error?: unknown }).error;
    if (typeof error === "string") return error;
  }
  return "";
}

async function readJson(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

function parseSettingsResponse(payload: unknown): StorefrontSettings | null {
  if (!payload || typeof payload !== "object") return null;
  const settings = (payload as { settings?: unknown }).settings;
  if (!settings || typeof settings !== "object") return null;

  const s = settings as Record<string, unknown>;
  if (
    typeof s.announcementEnabled !== "boolean" ||
    typeof s.announcement !== "string" ||
    typeof s.heroEyebrow !== "string" ||
    typeof s.heroTitle !== "string" ||
    typeof s.heroSubtitle !== "string" ||
    typeof s.heroCtaLabel !== "string" ||
    typeof s.heroCtaHref !== "string" ||
    typeof s.footerNote !== "string" ||
    !Array.isArray(s.featuredProductIds)
  ) {
    return null;
  }

  const rawIds: unknown[] = s.featuredProductIds;
  const featuredProductIds = rawIds.filter(
    (id): id is string => typeof id === "string"
  );
  if (featuredProductIds.length !== rawIds.length) return null;

  return {
    announcementEnabled: s.announcementEnabled,
    announcement: s.announcement,
    heroEyebrow: s.heroEyebrow,
    heroTitle: s.heroTitle,
    heroSubtitle: s.heroSubtitle,
    heroCtaLabel: s.heroCtaLabel,
    heroCtaHref: s.heroCtaHref,
    featuredProductIds: featuredProductIds.slice(0, MAX_FEATURED),
    footerNote: s.footerNote,
  };
}

function parseProductsResponse(
  payload: unknown
): StorefrontProductOption[] | null {
  if (!payload || typeof payload !== "object") return null;
  const rawProducts = (payload as { products?: unknown }).products;
  if (!Array.isArray(rawProducts)) return null;

  const items: unknown[] = rawProducts;
  const products: StorefrontProductOption[] = [];

  for (const item of items) {
    if (!item || typeof item !== "object") continue;
    const p = item as Record<string, unknown>;
    if (typeof p.id !== "string" || typeof p.name !== "string") continue;

    const rawPrice = typeof p.price === "number" ? p.price : Number(p.price);
    const rawStock = typeof p.stock === "number" ? p.stock : Number(p.stock);

    products.push({
      id: p.id,
      name: p.name,
      price: Number.isFinite(rawPrice) ? rawPrice : 0,
      stock: Number.isFinite(rawStock) ? rawStock : 0,
      image_url:
        typeof p.image_url === "string" && p.image_url.trim().length > 0
          ? p.image_url
          : DEFAULT_PRODUCT_IMAGE,
    });
  }

  return products;
}

function isSafeInternalHref(value: string): boolean {
  return (
    value.startsWith("/") && !value.startsWith("//") && !value.includes("\\")
  );
}

function StorefrontTextarea({
  id,
  label,
  value,
  onChange,
  placeholder,
  rows = 3,
  maxLength,
  hint,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  rows?: number;
  maxLength?: number;
  hint?: string;
}) {
  return (
    <div>
      <label
        htmlFor={id}
        className="block text-sm font-medium text-foreground mb-1.5"
      >
        {label}
      </label>
      <textarea
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        rows={rows}
        maxLength={maxLength}
        className="w-full rounded-xl bg-white border border-border px-3.5 py-2.5 text-base text-foreground placeholder:text-muted/70 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20 resize-y"
      />
      {hint && <p className="mt-1 text-xs text-muted">{hint}</p>}
    </div>
  );
}

function StorefrontPreview({ settings }: { settings: StorefrontSettings }) {
  const announcement = settings.announcement.trim();
  const showAnnouncement =
    settings.announcementEnabled && announcement.length > 0;
  const eyebrow = settings.heroEyebrow.trim();
  const title = settings.heroTitle.trim();
  const subtitle = settings.heroSubtitle.trim();
  const ctaLabel = settings.heroCtaLabel.trim();

  return (
    <section
      aria-labelledby="storefront-preview-heading"
      className="bg-white border border-border rounded-xl p-4 sm:p-5 space-y-3"
    >
      <div className="flex items-center justify-between gap-2">
        <h2
          id="storefront-preview-heading"
          className="font-serif text-xl font-semibold text-foreground"
        >
          Live preview
        </h2>
        <span className="text-xs text-muted">Home page</span>
      </div>

      <div className="overflow-hidden rounded-xl border border-border bg-artisanal">
        {showAnnouncement && (
          <div className="bg-foreground text-white text-center text-[11px] sm:text-xs px-3 py-2 flex items-center justify-center gap-1.5 leading-snug">
            <Megaphone
              className="h-3 w-3 shrink-0 text-white/80"
              aria-hidden="true"
            />
            <span className="break-words">{announcement}</span>
          </div>
        )}

        <div className="p-3 sm:p-4">
          <div className="relative overflow-hidden rounded-xl border border-border bg-white p-4 sm:p-5">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full bg-accent/10 blur-xl"
            />
            <div className="relative">
              {eyebrow && (
                <p className="text-[10px] font-semibold uppercase tracking-wider text-accent mb-1">
                  {eyebrow}
                </p>
              )}
              <p className="font-serif text-lg sm:text-xl font-semibold text-foreground leading-tight break-words">
                {title || "Hero title"}
              </p>
              {subtitle && (
                <p className="mt-1.5 text-xs text-muted leading-relaxed break-words">
                  {subtitle}
                </p>
              )}
              <span className="mt-3 inline-flex min-h-[36px] items-center justify-center rounded-xl bg-accent px-4 text-xs font-medium text-white">
                {ctaLabel || "Button label"}
              </span>
            </div>
          </div>

          {settings.featuredProductIds.length > 0 && (
            <p className="mt-3 flex items-center gap-1.5 text-[11px] text-muted">
              <Leaf className="h-3 w-3 text-accent" aria-hidden="true" />
              {settings.featuredProductIds.length} featured{" "}
              {settings.featuredProductIds.length === 1
                ? "product"
                : "products"}{" "}
              shown below the hero
            </p>
          )}
        </div>
      </div>

      <p className="text-xs text-muted">
        Preview uses your current edits. Save to publish them on the home page.
      </p>
    </section>
  );
}

export function AdminStorefront() {
  const router = useRouter();

  const [form, setForm] = useState<StorefrontSettings | null>(null);
  const [products, setProducts] = useState<StorefrontProductOption[]>([]);

  const [loadingSettings, setLoadingSettings] = useState(true);
  const [loadingProducts, setLoadingProducts] = useState(true);
  const [settingsError, setSettingsError] = useState("");
  const [productsError, setProductsError] = useState("");

  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [saveSuccess, setSaveSuccess] = useState("");

  const loadSettings = useCallback(async () => {
    setLoadingSettings(true);
    setSettingsError("");
    try {
      const res = await fetch("/api/admin/settings", { cache: "no-store" });
      const data = await readJson(res);

      if (res.status === 401 || res.status === 403) {
        setSettingsError(
          "Admin access required. Please log in with an authorized account."
        );
        return;
      }

      if (!res.ok) {
        throw new Error(
          getErrorMessage(data) || "Unable to load storefront settings"
        );
      }

      const settings = parseSettingsResponse(data);
      if (!settings) throw new Error("Unable to load storefront settings");
      setForm(settings);
    } catch (err) {
      setSettingsError(
        err instanceof Error && err.message
          ? err.message
          : "Unable to load storefront settings"
      );
    } finally {
      setLoadingSettings(false);
    }
  }, []);

  const loadProducts = useCallback(async () => {
    setLoadingProducts(true);
    setProductsError("");
    try {
      const res = await fetch("/api/admin/products", { cache: "no-store" });
      const data = await readJson(res);

      if (res.status === 401 || res.status === 403) {
        setProductsError(
          "Admin access required. Please log in with an authorized account."
        );
        return;
      }

      if (!res.ok) {
        throw new Error(getErrorMessage(data) || "Unable to load products");
      }

      const parsed = parseProductsResponse(data);
      if (!parsed) throw new Error("Unable to load products");
      setProducts(parsed);
    } catch (err) {
      setProductsError(
        err instanceof Error && err.message
          ? err.message
          : "Unable to load products"
      );
    } finally {
      setLoadingProducts(false);
    }
  }, []);

  useEffect(() => {
    void loadSettings();
    void loadProducts();
  }, [loadSettings, loadProducts]);

  const handleRetry = () => {
    void loadSettings();
    if (productsError || products.length === 0) {
      void loadProducts();
    }
  };

  const updateForm = useCallback((patch: Partial<StorefrontSettings>) => {
    setSaveError("");
    setSaveSuccess("");
    setForm((prev) => (prev ? { ...prev, ...patch } : prev));
  }, []);

  const toggleFeatured = (id: string) => {
    setSaveError("");
    setSaveSuccess("");
    setForm((prev) => {
      if (!prev) return prev;
      if (prev.featuredProductIds.includes(id)) {
        return {
          ...prev,
          featuredProductIds: prev.featuredProductIds.filter(
            (item) => item !== id
          ),
        };
      }
      if (prev.featuredProductIds.length >= MAX_FEATURED) return prev;
      return {
        ...prev,
        featuredProductIds: [...prev.featuredProductIds, id],
      };
    });
  };

  const moveFeatured = (id: string, direction: -1 | 1) => {
    setSaveError("");
    setSaveSuccess("");
    setForm((prev) => {
      if (!prev) return prev;
      const index = prev.featuredProductIds.indexOf(id);
      const target = index + direction;
      if (index < 0 || target < 0 || target >= prev.featuredProductIds.length) {
        return prev;
      }
      const next = [...prev.featuredProductIds];
      [next[index], next[target]] = [next[target], next[index]];
      return { ...prev, featuredProductIds: next };
    });
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!form || saving) return;

    setSaveError("");
    setSaveSuccess("");

    const payload: StorefrontSettings = {
      announcementEnabled: form.announcementEnabled,
      announcement: form.announcement.trim(),
      heroEyebrow: form.heroEyebrow.trim(),
      heroTitle: form.heroTitle.trim(),
      heroSubtitle: form.heroSubtitle.trim(),
      heroCtaLabel: form.heroCtaLabel.trim(),
      heroCtaHref: form.heroCtaHref.trim(),
      featuredProductIds: form.featuredProductIds,
      footerNote: form.footerNote.trim(),
    };

    if (!payload.heroTitle) {
      setSaveError("Hero title is required.");
      return;
    }
    if (!payload.heroCtaLabel) {
      setSaveError("Button label is required.");
      return;
    }
    if (!isSafeInternalHref(payload.heroCtaHref)) {
      setSaveError("Link must be an internal path starting with /");
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await readJson(res);

      if (!res.ok) {
        setSaveError(
          getErrorMessage(data) ||
            (res.status === 401 || res.status === 403
              ? "Admin access required. Please log in with an authorized account."
              : "Unable to save storefront settings")
        );
        return;
      }

      const saved = parseSettingsResponse(data);
      if (saved) setForm(saved);
      setSaveSuccess(
        "Storefront updated. Changes are live on the home page."
      );
      router.refresh();
    } catch {
      setSaveError("Network error while saving storefront settings.");
    } finally {
      setSaving(false);
    }
  };

  if (loadingSettings && !form) {
    return (
      <div
        className="space-y-5"
        aria-busy="true"
        aria-label="Loading storefront settings"
      >
        <div className="space-y-2">
          <div className="h-8 w-44 rounded-xl bg-border/60 animate-pulse" />
          <div className="h-4 w-full max-w-md rounded-lg bg-border/50 animate-pulse" />
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 sm:gap-6 items-start">
          <div className="lg:col-span-2 space-y-5">
            {[0, 1, 2].map((item) => (
              <div
                key={item}
                className="bg-white border border-border rounded-xl p-4 sm:p-6 space-y-3"
              >
                <div className="h-6 w-40 rounded-lg bg-border/60 animate-pulse" />
                <div className="h-11 w-full rounded-xl bg-border/40 animate-pulse" />
                <div className="h-11 w-full rounded-xl bg-border/40 animate-pulse" />
              </div>
            ))}
          </div>
          <div className="bg-white border border-border rounded-xl p-4 sm:p-5 space-y-3">
            <div className="h-6 w-32 rounded-lg bg-border/60 animate-pulse" />
            <div className="h-48 w-full rounded-xl bg-border/40 animate-pulse" />
          </div>
        </div>
      </div>
    );
  }

  if (!form) {
    return (
      <div
        role="alert"
        className="bg-white border border-border rounded-xl p-6 sm:p-8 text-center space-y-4"
      >
        <p className="text-base font-medium text-foreground">
          Couldn&apos;t load storefront settings
        </p>
        <p className="text-sm text-muted">
          {settingsError || "Unable to load storefront settings"}
        </p>
        <Button
          type="button"
          variant="outline"
          loading={loadingSettings}
          onClick={handleRetry}
        >
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          <span>Retry</span>
        </Button>
      </div>
    );
  }

  const atFeaturedLimit = form.featuredProductIds.length >= MAX_FEATURED;
  const productById = new Map(products.map((product) => [product.id, product]));

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-serif text-2xl font-semibold text-foreground">
            Storefront
          </h2>
          <p className="mt-0.5 text-sm text-muted">
            Edit the announcement bar, hero section and featured products shown
            on the home page.
          </p>
        </div>
        <Link
          href="/"
          className="shrink-0 min-h-[44px] px-4 rounded-xl bg-white border border-border text-sm font-medium text-foreground inline-flex items-center justify-center gap-1.5 hover:bg-background transition-colors"
        >
          <ExternalLink className="h-4 w-4" aria-hidden="true" />
          <span>Open storefront</span>
        </Link>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 sm:gap-6 items-start">
        <form
          onSubmit={handleSave}
          noValidate
          className="lg:col-span-2 space-y-5"
        >
          {saveError && (
            <div
              role="alert"
              className="rounded-xl border border-error/30 bg-error/10 px-4 py-3 text-sm text-error"
            >
              {saveError}
            </div>
          )}

          {saveSuccess && (
            <div
              role="status"
              className="rounded-xl border border-success/30 bg-success/10 px-4 py-3 text-sm text-success"
            >
              {saveSuccess}
            </div>
          )}

          {/* Announcement bar */}
          <section className="bg-white border border-border rounded-xl p-4 sm:p-6 space-y-4">
            <div>
              <h3 className="font-serif text-xl font-semibold text-foreground">
                Announcement bar
              </h3>
              <p className="mt-0.5 text-xs text-muted">
                A slim strip shown above the navbar on the home page.
              </p>
            </div>

            <label className="min-h-[44px] inline-flex items-center gap-2.5 text-sm font-medium text-foreground cursor-pointer">
              <input
                type="checkbox"
                checked={form.announcementEnabled}
                onChange={(e) =>
                  updateForm({ announcementEnabled: e.target.checked })
                }
                className="h-4 w-4 accent-[#B5573A]"
              />
              <span>Show announcement bar</span>
            </label>

            <Input
              id="storefront-announcement"
              label="Announcement text"
              type="text"
              value={form.announcement}
              onChange={(e) => updateForm({ announcement: e.target.value })}
              maxLength={160}
              placeholder="Free delivery on orders over ₹499"
              hint="Leave blank to hide the message even when the bar is on."
            />
          </section>

          {/* Hero */}
          <section className="bg-white border border-border rounded-xl p-4 sm:p-6 space-y-4">
            <div>
              <h3 className="font-serif text-xl font-semibold text-foreground">
                Hero section
              </h3>
              <p className="mt-0.5 text-xs text-muted">
                The first thing customers see at the top of the home page.
              </p>
            </div>

            <Input
              id="storefront-hero-eyebrow"
              label="Eyebrow"
              type="text"
              value={form.heroEyebrow}
              onChange={(e) => updateForm({ heroEyebrow: e.target.value })}
              maxLength={60}
              placeholder="Homemade in Tamil Nadu"
              hint="Small label above the title."
            />

            <Input
              id="storefront-hero-title"
              label="Hero title"
              type="text"
              value={form.heroTitle}
              onChange={(e) => updateForm({ heroTitle: e.target.value })}
              maxLength={80}
              placeholder="Small-batch pickles, snacks & podis"
              required
            />

            <StorefrontTextarea
              id="storefront-hero-subtitle"
              label="Hero subtitle"
              value={form.heroSubtitle}
              onChange={(value) => updateForm({ heroSubtitle: value })}
              placeholder="Handmade in a home kitchen with family recipes, packed with care and delivered across India."
              rows={3}
              maxLength={240}
              hint="Short supporting sentence under the title."
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                id="storefront-hero-cta-label"
                label="Button label"
                type="text"
                value={form.heroCtaLabel}
                onChange={(e) => updateForm({ heroCtaLabel: e.target.value })}
                maxLength={40}
                placeholder="Shop all products"
                required
              />

              <Input
                id="storefront-hero-cta-href"
                label="Button link"
                type="text"
                value={form.heroCtaHref}
                onChange={(e) => updateForm({ heroCtaHref: e.target.value })}
                maxLength={120}
                placeholder="/products"
                hint="Internal path starting with /"
                required
              />
            </div>
          </section>

          {/* Featured products */}
          <section className="bg-white border border-border rounded-xl p-4 sm:p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-1.5 sm:gap-3">
              <div>
                <h3 className="font-serif text-xl font-semibold text-foreground">
                  Featured products
                </h3>
                <p className="mt-0.5 text-xs text-muted">
                  Pick up to {MAX_FEATURED} products to highlight on the home
                  page. The display order below is the order customers see.
                </p>
              </div>
              <span className="shrink-0 self-start inline-flex items-center rounded-lg border border-border bg-background px-2.5 py-1 text-xs font-medium text-muted">
                {form.featuredProductIds.length} of {MAX_FEATURED} selected
              </span>
            </div>

            {form.featuredProductIds.length > 0 && (
              <div className="rounded-xl border border-border bg-background p-3 space-y-2">
                <p className="text-xs font-medium uppercase tracking-wider text-muted">
                  Display order
                </p>
                <ol className="space-y-1.5">
                  {form.featuredProductIds.map((id, index) => {
                    const product = productById.get(id);
                    const name = product?.name ?? "Unavailable product";
                    return (
                      <li
                        key={id}
                        className="flex items-center gap-1.5 sm:gap-2 rounded-xl border border-border bg-white pl-3 pr-1 py-1"
                      >
                        <span className="w-5 shrink-0 text-xs font-medium text-muted">
                          {index + 1}.
                        </span>
                        <span className="flex-1 min-w-0 truncate text-sm text-foreground">
                          {name}
                          {!product && (
                            <span className="text-muted">
                              {" "}
                              (not in catalogue)
                            </span>
                          )}
                        </span>
                        <button
                          type="button"
                          onClick={() => moveFeatured(id, -1)}
                          disabled={index === 0}
                          aria-label={`Move ${name} up`}
                          className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl text-foreground hover:bg-border/40 disabled:opacity-30 disabled:hover:bg-transparent transition-colors"
                        >
                          <ChevronUp className="h-4 w-4" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveFeatured(id, 1)}
                          disabled={
                            index === form.featuredProductIds.length - 1
                          }
                          aria-label={`Move ${name} down`}
                          className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl text-foreground hover:bg-border/40 disabled:opacity-30 disabled:hover:bg-transparent transition-colors"
                        >
                          <ChevronDown className="h-4 w-4" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleFeatured(id)}
                          aria-label={`Remove ${name} from featured`}
                          className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl text-muted hover:text-error transition-colors"
                        >
                          <X className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </li>
                    );
                  })}
                </ol>
              </div>
            )}

            {productsError ? (
              <div
                role="alert"
                className="rounded-xl border border-error/30 bg-error/10 px-4 py-3 text-sm text-error space-y-3"
              >
                <p>{productsError}</p>
                <Button
                  type="button"
                  variant="outline"
                  loading={loadingProducts}
                  onClick={() => {
                    void loadProducts();
                  }}
                >
                  <RefreshCw className="h-4 w-4" aria-hidden="true" />
                  <span>Retry products</span>
                </Button>
              </div>
            ) : loadingProducts ? (
              <div
                className="grid grid-cols-1 sm:grid-cols-2 gap-2.5"
                aria-busy="true"
                aria-label="Loading products"
              >
                {[0, 1, 2, 3].map((item) => (
                  <div
                    key={item}
                    className="h-[70px] rounded-xl border border-border bg-background animate-pulse"
                  />
                ))}
              </div>
            ) : products.length === 0 ? (
              <p className="rounded-xl border border-dashed border-border bg-background px-4 py-4 text-sm text-muted">
                No products found. Add products in the Products tab first.
              </p>
            ) : (
              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {products.map((product) => {
                  const checked = form.featuredProductIds.includes(product.id);
                  const disabled = !checked && atFeaturedLimit;
                  return (
                    <li key={product.id}>
                      <label
                        className={`flex items-center gap-3 rounded-xl border p-2.5 transition-colors ${
                          checked
                            ? "border-accent bg-accent/5"
                            : "border-border bg-white"
                        } ${
                          disabled
                            ? "opacity-60 cursor-not-allowed"
                            : "cursor-pointer hover:bg-background"
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          disabled={disabled}
                          onChange={() => toggleFeatured(product.id)}
                          aria-label={`Feature ${product.name}`}
                          className="h-4 w-4 shrink-0 accent-[#B5573A]"
                        />
                        <img
                          src={product.image_url}
                          alt=""
                          className="h-12 w-12 rounded-lg object-cover bg-background border border-border shrink-0"
                        />
                        <span className="flex-1 min-w-0">
                          <span className="block text-sm font-medium text-foreground truncate">
                            {product.name}
                          </span>
                          <span className="block text-xs text-muted">
                            {formatPrice(product.price)} ·{" "}
                            {product.stock > 0
                              ? `Stock: ${product.stock}`
                              : "Out of stock"}
                          </span>
                        </span>
                      </label>
                    </li>
                  );
                })}
              </ul>
            )}

            {!productsError &&
              !loadingProducts &&
              products.length > 0 &&
              atFeaturedLimit && (
                <p className="text-xs text-muted">
                  You&apos;ve selected the maximum of {MAX_FEATURED} featured
                  products. Remove one to pick another.
                </p>
              )}
          </section>

          {/* Footer note */}
          <section className="bg-white border border-border rounded-xl p-4 sm:p-6 space-y-4">
            <div>
              <h3 className="font-serif text-xl font-semibold text-foreground">
                Footer note
              </h3>
              <p className="mt-0.5 text-xs text-muted">
                Short note shown in the storefront footer on supported pages.
              </p>
            </div>

            <Input
              id="storefront-footer-note"
              label="Footer note"
              type="text"
              value={form.footerNote}
              onChange={(e) => updateForm({ footerNote: e.target.value })}
              maxLength={160}
              placeholder="Made in small batches, always."
            />
          </section>

          <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-3">
            <p className="text-xs text-muted">
              Changes go live on the home page as soon as you save.
            </p>
            <Button type="submit" loading={saving} disabled={saving}>
              Save storefront
            </Button>
          </div>
        </form>

        <aside className="lg:sticky lg:top-20">
          <StorefrontPreview settings={form} />
        </aside>
      </div>
    </div>
  );
}
