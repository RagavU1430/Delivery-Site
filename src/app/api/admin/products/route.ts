import { NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { z } from "zod";
import { CATALOGUE_TAG } from "@/lib/catalogue";
import { logAdminAction } from "@/lib/admin/audit";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireAdmin, slugify } from "../_auth";
import {
  deriveProductPricing,
  normalizeVariantInputs,
  productDetailFieldsSchema,
  PRODUCT_SELECT,
  variantsSchema,
  withSortedVariants,
  type ProductVariantRow,
} from "./_shared";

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
  ...productDetailFieldsSchema,
  variants: variantsSchema.optional(),
});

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

  const rows =
    (data as Array<{ variants?: ProductVariantRow[] | null }> | null) ?? [];
  return NextResponse.json({ products: rows.map(withSortedVariants) });
}

export async function POST(request: Request) {
  const { user, errorResponse } = await requireAdmin(request);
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
    const details = {
      description: (parsed.data.description ?? "").trim(),
      maker_story: (parsed.data.maker_story ?? "").trim(),
      ingredients: (parsed.data.ingredients ?? "").trim(),
      shelf_life: (parsed.data.shelf_life ?? "").trim(),
      delivery_estimate: (parsed.data.delivery_estimate ?? "").trim(),
    };

    const variants = normalizeVariantInputs(parsed.data.variants ?? []);
    // With pack variants the product mirrors its default pack price and the
    // total stock across packs; without variants it keeps the base price/stock.
    const derivedPricing = deriveProductPricing(variants);
    const productPrice = derivedPricing ? derivedPricing.price : price;
    const productStock = derivedPricing ? derivedPricing.stock : stock;

    const hasExplicitSlug = Boolean(
      parsed.data.slug && parsed.data.slug.length > 0
    );
    let slug = slugify(hasExplicitSlug ? parsed.data.slug! : name);
    if (!slug) {
      slug = `product-${Date.now().toString(36)}`;
    }

    const admin = createAdminClient();
    const insertProduct = (productSlug: string) =>
      admin
        .from("products")
        .insert({
          name,
          slug: productSlug,
          price: productPrice,
          stock: productStock,
          category_id,
          image_url,
          ...details,
        })
        .select("id")
        .single();

    let { data: created, error } = await insertProduct(slug);

    if (error?.code === "23505" && !hasExplicitSlug) {
      slug = `${slug}-${Date.now().toString(36)}`;
      const retry = await insertProduct(slug);
      created = retry.data;
      error = retry.error;
    }

    if (error || !created) {
      if (error?.code === "23505") {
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

    const productId = (created as { id: string }).id;

    if (variants.length > 0) {
      const { error: variantsError } = await admin
        .from("product_variants")
        .insert(
          variants.map((variant) => ({
            product_id: productId,
            label: variant.label,
            price: variant.price,
            stock: variant.stock,
            sort_order: variant.sort_order,
            is_default: variant.is_default,
          }))
        );

      if (variantsError) {
        // Roll back the product so a failed variant write never leaves a
        // half-created product behind.
        await admin.from("products").delete().eq("id", productId);
        return NextResponse.json(
          { error: "Unable to save product variants" },
          { status: 500 }
        );
      }
    }

    const { data: product } = await admin
      .from("products")
      .select(PRODUCT_SELECT)
      .eq("id", productId)
      .maybeSingle();

    revalidateTag(CATALOGUE_TAG);
    await logAdminAction({
      adminEmail: user.email ?? "",
      action: "product.create",
      entity: "product",
      entityId: productId,
      details: { name, slug },
    });
    return NextResponse.json(
      { product: product ? withSortedVariants(product) : null },
      { status: 201 }
    );
  } catch {
    return NextResponse.json(
      { error: "Invalid request body" },
      { status: 400 }
    );
  }
}
