"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import Link from "next/link";
import {
  Leaf,
  Loader2,
  Megaphone,
  ShoppingBag,
  SlidersHorizontal,
} from "lucide-react";
import { useCart } from "@/lib/cart/use-cart";
import { formatPrice } from "@/lib/utils/format";
import type { Category, Product, StorefrontSettings } from "@/types/database";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { Button } from "@/components/ui/Button";
import { CategoryChips } from "./CategoryChips";
import { FilterDrawer, type SortOption } from "./FilterDrawer";
import { ProductCard } from "./ProductCard";
import { ProductSkeletonGrid } from "./ProductSkeleton";

const PAGE_SIZE = 8;
const CLIENT_CACHE_TTL_MS = 30_000;

interface ProductGridProps {
  initialCategories: Category[];
  initialProducts: Product[];
  initialHasMore: boolean;
  isLoggedIn: boolean;
  isAdmin?: boolean;
  storefront: StorefrontSettings;
  featuredProducts: Product[];
}

interface ProductsResponse {
  products: Product[];
  hasMore: boolean;
}

interface CacheEntry extends ProductsResponse {
  createdAt: number;
}

interface QueryState {
  categoryId: string;
  search: string;
  sortBy: SortOption;
  inStockOnly: boolean;
  offset: number;
}

function buildProductQueryString(query: QueryState): string {
  const params = new URLSearchParams();
  if (query.categoryId && query.categoryId !== "all") {
    params.set("category", query.categoryId);
  }
  if (query.search.trim()) {
    params.set("q", query.search.trim());
  }
  if (query.sortBy !== "newest") {
    params.set("sort", query.sortBy);
  }
  if (query.inStockOnly) {
    params.set("inStock", "1");
  }
  if (query.offset > 0) {
    params.set("offset", String(query.offset));
  }
  params.set("limit", String(PAGE_SIZE));
  return params.toString();
}

export function ProductGrid({
  initialCategories,
  initialProducts,
  initialHasMore,
  isLoggedIn,
  isAdmin = false,
  storefront,
  featuredProducts,
}: ProductGridProps) {
  const [products, setProducts] = useState<Product[]>(initialProducts);
  const [hasMore, setHasMore] = useState(initialHasMore);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [reloadToken, setReloadToken] = useState(0);

  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [sortBy, setSortBy] = useState<SortOption>("newest");
  const [inStockOnly, setInStockOnly] = useState(false);
  const [filterOpen, setFilterOpen] = useState(false);
  const { totalCount, subtotal, addItem } = useCart();

  const isFirstRender = useRef(true);
  const cartBarRef = useRef<HTMLDivElement>(null);
  const flyIdRef = useRef(0);
  const popTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const requestIdRef = useRef(0);
  const activeQueryKeyRef = useRef("");

  const queryCacheRef = useRef<Map<string, CacheEntry> | null>(null);
  if (queryCacheRef.current === null) {
    const initialQuery = buildProductQueryString({
      categoryId: "all",
      search: "",
      sortBy: "newest",
      inStockOnly: false,
      offset: 0,
    });
    queryCacheRef.current = new Map([
      [
        initialQuery,
        {
          products: initialProducts,
          hasMore: initialHasMore,
          createdAt: Date.now(),
        },
      ],
    ]);
  }

  const [cartPopped, setCartPopped] = useState(false);
  const [flyingItems, setFlyingItems] = useState<
    Array<{
      id: number;
      src: string;
      left: number;
      top: number;
      width: number;
      height: number;
      dx: number;
      dy: number;
    }>
  >([]);

  const resolveCategoryId = useCallback(
    (slug: string) => {
      if (slug === "all") return "all";
      return initialCategories.find((c) => c.slug === slug)?.id ?? "all";
    },
    [initialCategories]
  );

  // Debounce only keystrokes; category/sort/stock changes respond immediately.
  useEffect(() => {
    if (search === debouncedSearch) return;
    const timer = setTimeout(
      () => setDebouncedSearch(search),
      search ? 150 : 0
    );
    return () => clearTimeout(timer);
  }, [search, debouncedSearch]);

  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }

    const queryKey = buildProductQueryString({
      categoryId: resolveCategoryId(selectedCategory),
      search: debouncedSearch,
      sortBy,
      inStockOnly,
      offset: 0,
    });
    activeQueryKeyRef.current = queryKey;

    // Serve recent filter combinations instantly from memory.
    const cached = queryCacheRef.current?.get(queryKey);
    if (cached && Date.now() - cached.createdAt < CLIENT_CACHE_TTL_MS) {
      abortRef.current?.abort();
      requestIdRef.current += 1;
      setProducts(cached.products);
      setHasMore(cached.hasMore);
      setLoading(false);
      setLoadError("");
      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const requestId = ++requestIdRef.current;

    setLoading(true);
    setLoadError("");

    fetch(`/api/products?${queryKey}`, { signal: controller.signal })
      .then(async (res) => {
        if (!res.ok) throw new Error("Failed to load products");
        return (await res.json()) as ProductsResponse;
      })
      .then((data) => {
        if (requestId !== requestIdRef.current) return;
        const result: ProductsResponse = {
          products: data.products ?? [],
          hasMore: Boolean(data.hasMore),
        };
        queryCacheRef.current?.set(queryKey, {
          ...result,
          createdAt: Date.now(),
        });
        if ((queryCacheRef.current?.size ?? 0) > 40) {
          const oldestKey = queryCacheRef.current?.keys().next().value;
          if (oldestKey) queryCacheRef.current?.delete(oldestKey);
        }
        setProducts(result.products);
        setHasMore(result.hasMore);
        setLoading(false);
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === "AbortError") return;
        if (requestId !== requestIdRef.current) return;
        setLoadError("Couldn't load products. Please try again.");
        setLoading(false);
      });
  }, [
    debouncedSearch,
    selectedCategory,
    sortBy,
    inStockOnly,
    resolveCategoryId,
    reloadToken,
  ]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      if (popTimerRef.current) clearTimeout(popTimerRef.current);
    };
  }, []);

  // A completed checkout marks this tab in session storage. Refresh the
  // catalogue data on return so stock changes are visible without reloading.
  useEffect(() => {
    if (window.sessionStorage.getItem("sirunalli-stock-changed")) {
      window.sessionStorage.removeItem("sirunalli-stock-changed");
      queryCacheRef.current?.clear();
      setReloadToken((token) => token + 1);
    }
  }, []);

  const handleLoadMore = async () => {
    if (loadingMore || loading) return;
    const offset = products.length;
    const queryKey = buildProductQueryString({
      categoryId: resolveCategoryId(selectedCategory),
      search: debouncedSearch,
      sortBy,
      inStockOnly,
      offset,
    });
    const expectedActiveKey = activeQueryKeyRef.current;

    setLoadingMore(true);
    setLoadError("");
    try {
      const res = await fetch(`/api/products?${queryKey}`);
      if (!res.ok) throw new Error("Failed to load products");
      const data = (await res.json()) as ProductsResponse;
      if (activeQueryKeyRef.current !== expectedActiveKey) return;

      const nextPage = data.products ?? [];
      setProducts((prev) => {
        const existingIds = new Set(prev.map((item) => item.id));
        return [...prev, ...nextPage.filter((item) => !existingIds.has(item.id))];
      });
      setHasMore(Boolean(data.hasMore));
    } catch {
      setLoadError("Couldn't load more products. Please try again.");
    } finally {
      setLoadingMore(false);
    }
  };

  const handleAddToCart = useCallback(
    (product: Product, sourceEl?: HTMLElement | null) => {
      addItem(product);

      if (popTimerRef.current) {
        clearTimeout(popTimerRef.current);
      }
      setCartPopped(false);
      requestAnimationFrame(() => {
        setCartPopped(true);
      });
      popTimerRef.current = setTimeout(() => {
        setCartPopped(false);
      }, 340);

      const prefersReducedMotion =
        typeof window !== "undefined" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;

      if (prefersReducedMotion || !sourceEl) return;

      const sourceRect = sourceEl.getBoundingClientRect();
      const targetRect = cartBarRef.current?.getBoundingClientRect();
      const targetX = targetRect
        ? targetRect.left + 28
        : window.innerWidth / 2;
      const targetY = targetRect
        ? targetRect.top + targetRect.height / 2
        : window.innerHeight - 40;

      const thumbSize = Math.min(sourceRect.width, 72);
      const startLeft = sourceRect.left + (sourceRect.width - thumbSize) / 2;
      const startTop = sourceRect.top + (sourceRect.height - thumbSize) / 2;
      const dx = targetX - (startLeft + thumbSize / 2);
      const dy = targetY - (startTop + thumbSize / 2);

      const id = ++flyIdRef.current;
      setFlyingItems((prev) => [
        ...prev,
        {
          id,
          src: product.image_url,
          left: startLeft,
          top: startTop,
          width: thumbSize,
          height: thumbSize,
          dx,
          dy,
        },
      ]);

      setTimeout(() => {
        setFlyingItems((prev) => prev.filter((item) => item.id !== id));
      }, 520);
    },
    [addItem]
  );

  const handleResetFilters = () => {
    setSortBy("newest");
    setInStockOnly(false);
  };

  const isUpdating = loading && products.length > 0;

  const announcementText = storefront.announcement.trim();
  const showAnnouncement =
    storefront.announcementEnabled && announcementText.length > 0;
  const heroTitle = storefront.heroTitle.trim();
  const heroEyebrow = storefront.heroEyebrow.trim();
  const heroSubtitle = storefront.heroSubtitle.trim();
  const heroCtaLabel = storefront.heroCtaLabel.trim();
  const heroCtaHref = storefront.heroCtaHref.trim() || "/products";
  const showHero = heroTitle.length > 0;
  const hasFeatured = featuredProducts.length > 0;

  return (
    <div className="min-h-screen flex flex-col bg-artisanal">
      {showAnnouncement && (
        <div className="bg-foreground text-white text-center text-xs sm:text-sm px-3 py-2">
          <p className="mx-auto max-w-6xl flex items-center justify-center gap-1.5 leading-snug">
            <Megaphone
              className="h-3.5 w-3.5 shrink-0 text-white/80"
              aria-hidden="true"
            />
            <span className="break-words">{announcementText}</span>
          </p>
        </div>
      )}

      <Navbar
        search={search}
        onSearchChange={setSearch}
        cartCount={totalCount}
        isLoggedIn={isLoggedIn}
        isAdmin={isAdmin}
      />

      <main
        className={`flex-1 mx-auto w-full max-w-6xl px-3 sm:px-4 py-5 sm:py-6 ${
          totalCount > 0 ? "pb-28" : ""
        }`}
      >
        {showHero && (
          <section
            aria-labelledby="storefront-hero-title"
            className="storefront-hero relative overflow-hidden bg-white border border-border rounded-xl p-5 sm:p-8 mb-5 sm:mb-6"
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-12 -top-12 h-44 w-44 rounded-full bg-accent/10 blur-2xl"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute right-5 bottom-5 hidden sm:flex h-16 w-16 items-center justify-center rounded-full bg-accent/10 text-accent"
            >
              <Leaf className="h-7 w-7" />
            </div>

            <div className="relative max-w-2xl">
              {heroEyebrow && (
                <p className="text-xs sm:text-sm font-semibold uppercase tracking-wider text-accent mb-2">
                  {heroEyebrow}
                </p>
              )}
              <h1
                id="storefront-hero-title"
                className="font-serif text-2xl sm:text-3xl lg:text-4xl font-semibold text-foreground leading-tight break-words"
              >
                {heroTitle}
              </h1>
              {heroSubtitle && (
                <p className="mt-2.5 sm:mt-3 text-sm sm:text-base text-muted max-w-2xl leading-relaxed">
                  {heroSubtitle}
                </p>
              )}
              <div className="mt-4 sm:mt-5">
                {heroCtaLabel && (
                  <Link
                    href={heroCtaHref}
                    className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-accent px-5 text-sm font-medium text-white hover:bg-accent-hover active:bg-accent-hover transition-colors"
                  >
                    {heroCtaLabel}
                  </Link>
                )}
              </div>
            </div>
          </section>
        )}

        {hasFeatured && (
          <section
            aria-labelledby="featured-products-heading"
            className="mb-6 sm:mb-8"
          >
            <h2
              id="featured-products-heading"
              className="font-serif text-xl sm:text-2xl font-semibold text-foreground mb-3 sm:mb-4"
            >
              Featured this month
            </h2>
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2.5 sm:gap-4">
              {featuredProducts.map((product, index) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  onAdd={handleAddToCart}
                  priority={index < 4}
                />
              ))}
            </div>
          </section>
        )}

        <div className="mb-6 mt-8">
          <p className="text-xs font-semibold tracking-widest text-accent mb-2">A LITTLE TASTE OF HOME</p>
          <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-foreground">Find your favourites</h2>
          <p className="text-sm text-muted mt-2">Homemade flavours, delivered to your doorstep.</p>
        </div>

        <div className="flex items-center justify-between gap-2 sm:gap-3 mb-5 sm:mb-6">
          <div className="flex-1 min-w-0">
            <CategoryChips
              categories={initialCategories}
              selectedSlug={selectedCategory}
              onSelect={setSelectedCategory}
            />
          </div>

          <button
            type="button"
            onClick={() => setFilterOpen(true)}
            aria-label="Open filters and sorting"
            className="shrink-0 min-h-[44px] px-3 sm:px-4 rounded-xl bg-white border border-border text-sm font-medium text-foreground inline-flex items-center gap-2 hover:bg-background active:bg-border/40 transition-colors"
          >
            <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
            <span>Filter</span>
          </button>
        </div>

        {loading && products.length === 0 ? (
          <ProductSkeletonGrid count={PAGE_SIZE} />
        ) : loadError && products.length === 0 ? (
          <div className="py-16 text-center space-y-4">
            <p className="text-base text-muted" role="alert">
              {loadError}
            </p>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                queryCacheRef.current?.clear();
                setReloadToken((value) => value + 1);
              }}
            >
              Try again
            </Button>
          </div>
        ) : products.length === 0 ? (
          <div className="py-16 text-center">
            <p className="text-base text-muted">No products found</p>
          </div>
        ) : (
          <>
            <div className="relative">
              {isUpdating && (
                <div className="pointer-events-none absolute inset-x-0 -top-2 z-10 flex justify-center">
                  <span
                    role="status"
                    className="inline-flex items-center gap-1.5 rounded-full border border-border bg-white/95 px-3 py-1 text-xs text-muted shadow-sm"
                  >
                    <Loader2
                      className="h-3.5 w-3.5 animate-spin"
                      aria-hidden="true"
                    />
                    Updating
                  </span>
                </div>
              )}

              <div
                aria-busy={loading}
                className={`grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2.5 sm:gap-4 transition-opacity duration-150 ${
                  isUpdating ? "opacity-60 pointer-events-none" : "opacity-100"
                }`}
              >
                {products.map((product, index) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    onAdd={handleAddToCart}
                    priority={index < 4}
                    index={index}
                  />
                ))}
              </div>
            </div>

            {loadError && (
              <p role="alert" className="mt-4 text-center text-sm text-error">
                {loadError}
              </p>
            )}

            {hasMore && (
              <div className="mt-8 flex justify-center">
                <Button
                  type="button"
                  variant="outline"
                  loading={loadingMore}
                  onClick={handleLoadMore}
                >
                  Load more
                </Button>
              </div>
            )}
          </>
        )}
      </main>

      <Footer />

      <FilterDrawer
        open={filterOpen}
        onClose={() => setFilterOpen(false)}
        sortBy={sortBy}
        onSortChange={setSortBy}
        inStockOnly={inStockOnly}
        onInStockChange={setInStockOnly}
        onReset={handleResetFilters}
      />

      {flyingItems.map((item) => (
        <img
          key={item.id}
          src={item.src}
          alt=""
          aria-hidden="true"
          style={
            {
              left: `${item.left}px`,
              top: `${item.top}px`,
              width: `${item.width}px`,
              height: `${item.height}px`,
              "--fly-dx": `${item.dx}px`,
              "--fly-dy": `${item.dy}px`,
            } as CSSProperties
          }
          className="fixed z-40 pointer-events-none rounded-xl object-cover shadow-md border border-border bg-white animate-fly-to-cart"
        />
      ))}

      {totalCount > 0 && (
        <div className="fixed bottom-0 inset-x-0 z-30 px-3 sm:px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pointer-events-none">
          <div
            ref={cartBarRef}
            className={`mx-auto max-w-md sm:max-w-lg pointer-events-auto bg-foreground text-white rounded-xl border border-foreground/10 shadow-lg px-4 py-2.5 flex items-center justify-between gap-3 ${
              cartPopped ? "animate-cart-bar-pop" : ""
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <ShoppingBag
                className="h-5 w-5 shrink-0 text-white/90"
                aria-hidden="true"
              />
              <div className="text-sm sm:text-base font-medium truncate">
                <span>
                  {totalCount} {totalCount === 1 ? "item" : "items"}
                </span>
                <span className="mx-1.5 text-white/50">·</span>
                <span className="font-semibold">{formatPrice(subtotal)}</span>
              </div>
            </div>

            <Link
              href="/cart"
              className="shrink-0 min-h-[44px] px-4 rounded-xl bg-accent hover:bg-accent-hover active:bg-accent-hover text-white text-sm font-medium inline-flex items-center justify-center transition-colors"
            >
              View cart
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
