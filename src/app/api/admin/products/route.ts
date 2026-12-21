import { NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { z } from "zod";
import { CATALOGUE_TAG } from "@/lib/catalogue";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireAdmin, slugify } from "../_auth";

const createProductSchema = z.object({
  name: z.string().trim().min(1, "Product name is required").max(120),
  slug: z.string().trim().max(140).optional(),
  price: z.coerce
    .number()
    .int("Price must be a whole number")
    .min(0, "Price must be 0 or more"),
  stock: z.coerce
    .number()
    .int("Stock must be a whole number")
    .min(0, "Stock must be 0 or more"),
  category_id: z.string().uuid("Select a valid category"),
  image_url: z.string().trim().min(1, "Image URL is required"),
});

const PRODUCT_SELECT =
  "id, name, slug, price, image_url, stock, category_id, created_at, categories(id, name, slug)";

export async function GET() {
  const { errorResponse } = await requireAdmin();
  if (errorResponse) return errorResponse;

  const admin = createAdminClient();
  const { data, error } = await admin
    .from("products")
    .select(PRODUCT_SELECT)
    .order("created_at", { ascending: false });

  if (error) {
    return NextResponse.json(
      { error: "Unable to load products" },
      { status: 500 }
    );
  }

  return NextResponse.json({ products: data ?? [] });
}

export async function POST(request: Request) {
  const { errorResponse } = await requireAdmin();
  if (errorResponse) return errorResponse;

  try {
    const body = await request.json();
    const parsed = createProductSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid product data" },
        { status: 400 }
      );
    }

    const { name, price, stock, category_id, image_url } = parsed.data;
    const hasExplicitSlug = Boolean(parsed.data.slug && parsed.data.slug.length > 0);
    let slug = slugify(hasExplicitSlug ? parsed.data.slug! : name);
    if (!slug) {
      slug = `product-${Date.now().toString(36)}`;
    }

    const admin = createAdminClient();
    let { data, error } = await admin
      .from("products")
      .insert({ name, slug, price, stock, category_id, image_url })
      .select(PRODUCT_SELECT)
      .single();

    if (error?.code === "23505" && !hasExplicitSlug) {
      slug = `${slug}-${Date.now().toString(36)}`;
      const retry = await admin
        .from("products")
        .insert({ name, slug, price, stock, category_id, image_url })
        .select(PRODUCT_SELECT)
        .single();
      data = retry.data;
      error = retry.error;
    }

    if (error) {
      if (error.code === "23505") {
        return NextResponse.json(
          { error: "A product with this slug already exists" },
          { status: 409 }
        );
      }
      return NextResponse.json(
        { error: "Unable to create product" },
        { status: 500 }
      );
    }

    revalidateTag(CATALOGUE_TAG);
    return NextResponse.json({ product: data }, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: "Invalid request body" },
      { status: 400 }
    );
  }
}
