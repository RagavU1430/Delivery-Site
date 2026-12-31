import type { Metadata } from "next";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { isAdminEmail } from "@/app/api/admin/_auth";
import {
  getCachedProductBySlug,
  getCachedRelatedProducts,
} from "@/lib/catalogue";
import { createClient } from "@/lib/supabase/server";
import { ProductDetailView } from "@/components/products/ProductDetailView";

interface ProductDetailPageProps {
  params: Promise<{ slug: string }>;
}

const FALLBACK_DESCRIPTION =
  "Homemade in small batches in a home kitchen in Tamil Nadu, and delivered across India.";

export async function generateMetadata({
  params,
}: ProductDetailPageProps): Promise<Metadata> {
  const { slug } = await params;
  const product = await getCachedProductBySlug(slug);

  if (!product) {
    return { title: "Product not found · Sirunalli" };
  }

  const description =
    product.description?.trim() ||
    product.maker_story?.trim() ||
    `${product.name} — ${FALLBACK_DESCRIPTION}`;
  const title = `${product.name} · Sirunalli`;

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      images: product.image_url ? [{ url: product.image_url }] : undefined,
    },
  };
}

export default async function ProductDetailPage({
  params,
}: ProductDetailPageProps) {
  const { slug } = await params;
  const product = await getCachedProductBySlug(slug);

  if (!product) {
    notFound();
  }

  const cookieStore = await cookies();
  const hasAuthCookie = cookieStore
    .getAll()
    .some((c) => c.name.startsWith("sb-") && c.name.includes("auth-token"));

  const relatedPromise = getCachedRelatedProducts(
    product.category_id,
    product.id
  );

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

  const related = await relatedPromise;

  return (
    <ProductDetailView
      key={product.id}
      product={product}
      related={related}
      isLoggedIn={isLoggedIn}
      isAdmin={isAdmin}
    />
  );
}
