import { unstable_cache } from "next/cache";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import type {
  Category,
  Product,
  ProductDetail,
  ProductVariant,
} from "@/types/database";

export const CATALOGUE_TAG = "catalogue";

export type ProductSort = "newest" | "price_asc" | "price_desc";

export interface ProductQuery {
  categoryId: string | null;
  search: string;
  sort: ProductSort;
  inStockOnly: boolean;
  offset: number;
  limit: number;
}

export interface ProductQueryResult {
  products: Product[];
  hasMore: boolean;
}

function getPublicClient() {
  return createSupabaseClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    }
  );
}

/**
 * Categories are public read-only data. Cache them on the server so every
 * storefront request does not pay a round-trip to Supabase.
 */
export const getCachedCategories = unstable_cache(
  async (): Promise<Category[]> => {
    try {
      const supabase = getPublicClient();
      const { data, error } = await supabase
        .from("categories")
        .select("*")
        .order("name", { ascending: true });

      if (error) return [];
      return (data as Category[]) ?? [];
    } catch {
      return [];
    }
  },
  ["catalogue-categories"],
  { revalidate: 300, tags: [CATALOGUE_TAG] }
);

/**
 * Cached product listing used by both the server-rendered storefront and the
 * client search/filter API. Admin mutations and orders call revalidateTag()
 * so stock/product changes show up immediately.
 */
export const getCachedProducts = unstable_cache(
  async (query: ProductQuery): Promise<ProductQueryResult> => {
    try {
      const supabase = getPublicClient();
      let request = supabase.from("products").select("*");

      if (query.categoryId) {
        request = request.eq("category_id", query.categoryId);
      }

      if (query.search) {
        request = request.ilike("name", `%${query.search}%`);
      }

      if (query.inStockOnly) {
        request = request.gt("stock", 0);
      }

      if (query.sort === "price_asc") {
        request = request.order("price", { ascending: true });
      } else if (query.sort === "price_desc") {
        request = request.order("price", { ascending: false });
      } else {
        request = request.order("created_at", { ascending: false });
      }

      // Fetch one extra row to know whether another page exists.
      const { data, error } = await request.range(
        query.offset,
        query.offset + query.limit
      );

      if (error) return { products: [], hasMore: false };

      const rows = (data as Product[]) ?? [];
      const hasMore = rows.length > query.limit;

      return {
        products: hasMore ? rows.slice(0, query.limit) : rows,
        hasMore,
      };
    } catch {
      return { products: [], hasMore: false };
    }
  },
  ["catalogue-products"],
  { revalidate: 60, tags: [CATALOGUE_TAG] }
);

/**
 * Fetch a small set of products by id (used for admin-picked featured products
 * on the storefront home page), preserving the order of the requested ids.
 */
export const getCachedProductsByIds = unstable_cache(
  async (ids: string[]): Promise<Product[]> => {
    const wanted = ids.slice(0, 8);
    if (wanted.length === 0) return [];

    try {
      const supabase = getPublicClient();
      const { data, error } = await supabase
        .from("products")
        .select("*")
        .in("id", wanted);

      if (error) return [];

      const rows = (data as Product[]) ?? [];
      const byId = new Map(rows.map((row) => [row.id, row]));
      return wanted
        .map((id) => byId.get(id))
        .filter((row): row is Product => Boolean(row));
    } catch {
      return [];
    }
  },
  ["catalogue-products-by-ids"],
  { revalidate: 60, tags: [CATALOGUE_TAG] }
);

/**
 * Full product record for the detail page: product fields, its category and
 * all pack variants sorted for display. Cached under CATALOGUE_TAG so admin
 * product edits and order stock deductions surface immediately.
 */
export const getCachedProductBySlug = unstable_cache(
  async (slug: string): Promise<ProductDetail | null> => {
    try {
      const supabase = getPublicClient();
      const { data, error } = await supabase
        .from("products")
        .select(
          "*, categories(id, name, slug), product_variants(id, product_id, label, price, stock, sort_order, is_default)"
        )
        .eq("slug", slug)
        .maybeSingle();

      if (error || !data) return null;

      const { categories, product_variants, ...product } = data as Product & {
        categories: Category | null;
        product_variants: ProductVariant[] | null;
      };

      const variants = [...(product_variants ?? [])].sort(
        (a, b) =>
          Number(b.is_default) - Number(a.is_default) ||
          a.sort_order - b.sort_order
      );

      return {
        ...product,
        category: categories ?? null,
        variants,
      };
    } catch {
      return null;
    }
  },
  ["catalogue-product-by-slug"],
  { revalidate: 60, tags: [CATALOGUE_TAG] }
);

/**
 * Other in-stock products from the same category, used by the "You may also
 * like" strip on the product detail page.
 */
export const getCachedRelatedProducts = unstable_cache(
  async (
    categoryId: string,
    excludeProductId: string,
    limit = 4
  ): Promise<Product[]> => {
    try {
      const supabase = getPublicClient();
      const { data, error } = await supabase
        .from("products")
        .select("*")
        .eq("category_id", categoryId)
        .neq("id", excludeProductId)
        .order("stock", { ascending: false })
        .order("created_at", { ascending: false })
        .limit(limit);

      if (error) return [];
      return (data as Product[]) ?? [];
    } catch {
      return [];
    }
  },
  ["catalogue-related-products"],
  { revalidate: 60, tags: [CATALOGUE_TAG] }
);

export function normalizeProductQuery(
  input: Partial<ProductQuery> & { categoryId?: string | null }
): ProductQuery {
  return {
    categoryId: input.categoryId || null,
    search: (input.search || "").trim(),
    sort:
      input.sort === "price_asc" || input.sort === "price_desc"
        ? input.sort
        : "newest",
    inStockOnly: Boolean(input.inStockOnly),
    offset: Math.max(0, Math.floor(input.offset || 0)),
    limit: Math.min(24, Math.max(1, Math.floor(input.limit || 8))),
  };
}
