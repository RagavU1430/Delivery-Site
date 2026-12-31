import { cookies } from "next/headers";
import { isAdminEmail } from "@/app/api/admin/_auth";
import {
  getCachedCategories,
  getCachedProducts,
  getCachedProductsByIds,
  normalizeProductQuery,
} from "@/lib/catalogue";
import { getCachedStorefrontSettings } from "@/lib/settings";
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
  const storefrontPromise = getCachedStorefrontSettings();

  let isLoggedIn = false;
  let isAdmin = false;
  if (hasAuthCookie) {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    isLoggedIn = Boolean(user);
    isAdmin = await isAdminEmail(user?.email);
  }

  const [categories, initialProducts, storefront] = await Promise.all([
    categoriesPromise,
    productsPromise,
    storefrontPromise,
  ]);
  // Featured ids come from the settings row, so this runs after settings resolve.
  const featuredProducts = await getCachedProductsByIds(
    storefront.featuredProductIds
  );

  return (
    <ProductGrid
      initialCategories={categories}
      initialProducts={initialProducts.products}
      initialHasMore={initialProducts.hasMore}
      isLoggedIn={isLoggedIn}
      isAdmin={isAdmin}
      storefront={storefront}
      featuredProducts={featuredProducts}
    />
  );
}
