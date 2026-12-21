import { unstable_cache } from "next/cache";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import type { Category, Product } from "@/types/database";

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
