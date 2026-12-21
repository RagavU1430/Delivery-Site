import { cookies } from "next/headers";
import { getCachedCategories, getCachedProducts, normalizeProductQuery } from "@/lib/catalogue";
import { createClient } from "@/lib/supabase/server";
import { ProductGrid } from "@/components/products/ProductGrid";

const PAGE_SIZE = 8;

export default async function ProductsPage() {
  const cookieStore = await cookies();
  const hasAuthCookie = cookieStore
    .getAll()
    .some((c) => c.name.startsWith("sb-") && c.name.includes("auth-token"));

  // Cached catalogue queries return in milliseconds after the first hit.
  const categoriesPromise = getCachedCategories();
  const productsPromise = getCachedProducts(
    normalizeProductQuery({ sort: "newest", offset: 0, limit: PAGE_SIZE })
  );

  let isLoggedIn = false;
  if (hasAuthCookie) {
    const supabase = await createClient();
    const { data } = await supabase.auth.getSession();
    isLoggedIn = Boolean(data.session);
  }

  const [categories, initialProducts] = await Promise.all([
    categoriesPromise,
    productsPromise,
  ]);

  return (
    <ProductGrid
      initialCategories={categories}
      initialProducts={initialProducts.products}
      initialHasMore={initialProducts.hasMore}
      isLoggedIn={isLoggedIn}
    />
  );
}
