import { NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { z } from "zod";
import { CATALOGUE_TAG } from "@/lib/catalogue";
import { logAdminAction } from "@/lib/admin/audit";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireAdmin, slugify } from "../../_auth";
import {
  DETAIL_TEXT_FIELDS,
  deriveProductPricing,
  normalizeVariantInputs,
  productDetailFieldsSchema,
  PRODUCT_SELECT,
  variantsSchema,
  withSortedVariants,
  type NormalizedVariant,
} from "../_shared";

const uuidSchema = z.string().uuid("Invalid product ID");

const updateProductSchema = z
  .object({
    name: z.string().trim().min(1, "Product name is required").max(120).optional(),
    slug: z.string().trim().min(1).max(140).optional(),
    price: z.coerce
      .number()
      .int("Price must be a whole number")
      .min(0, "Price must be 0 or more")
      .optional(),
    stock: z.coerce
      .number()
      .int("Stock must be a whole number")
      .min(0, "Stock must be 0 or more")
      .optional(),
    category_id: z.string().uuid("Select a valid category").optional(),
    image_url: z.string().trim().min(1, "Image URL is required").optional(),
    ...productDetailFieldsSchema,
    variants: variantsSchema.optional(),
  })
  .refine((obj) => Object.keys(obj).length > 0, {
    message: "At least one field must be updated",
  });

interface ExistingVariantRow {
  id: string;
  label: string;
}

interface VariantPricingRow {
  price: number;
  stock: number;
  sort_order: number;
  is_default: boolean;
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { user, errorResponse } = await requireAdmin(request);
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  if (!uuidSchema.safeParse(id).success) {
    return NextResponse.json({ error: "Invalid product ID" }, { status: 400 });
  }

  try {
    const body = await request.json();
    const parsed = updateProductSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid product update" },
        { status: 400 }
      );
    }

    const admin = createAdminClient();

    const { data: existingProduct, error: existingError } = await admin
      .from("products")
      .select("id")
      .eq("id", id)
      .maybeSingle();

    if (existingError) {
      return NextResponse.json(
        { error: "Unable to update product" },
        { status: 500 }
      );
    }

    if (!existingProduct) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 });
    }

    const { variants: rawVariants, ...fields } = parsed.data;
    const variantsProvided = rawVariants !== undefined;
    const variants: NormalizedVariant[] | null = variantsProvided
      ? normalizeVariantInputs(rawVariants ?? [])
      : null;

    const updates: Record<string, unknown> = { ...fields };
    if (typeof updates.slug === "string" && updates.slug) {
      updates.slug = slugify(updates.slug);
    }
    for (const key of DETAIL_TEXT_FIELDS) {
      if (typeof updates[key] === "string") {
        updates[key] = (updates[key] as string).trim();
      }
    }

    // When variants are supplied, the product-level price/stock are derived
    // from them (default pack price, total stock across packs).
    const derivedPricing = variants ? deriveProductPricing(variants) : null;
    if (derivedPricing) {
      updates.price = derivedPricing.price;
      updates.stock = derivedPricing.stock;
    }

    if (Object.keys(updates).length > 0) {
      const { error: updateError } = await admin
        .from("products")
        .update(updates)
        .eq("id", id);

      if (updateError) {
        if (updateError.code === "23505") {
          return NextResponse.json(
            { error: "A product with this slug already exists" },
            { status: 409 }
          );
        }
        return NextResponse.json(
          { error: "Unable to update product" },
          { status: 500 }
        );
      }
    }

    if (variants) {
      // Replace strategy: delete packs that are no longer in the payload, then
      // upsert the rest by (product_id, label). Packs that survive keep their
      // ids, so existing order_items.variant_id references stay intact; removed
      // packs become NULL there (ON DELETE SET NULL) while variant_label keeps
      // the historical text.
      const { data: existingVariants, error: existingVariantsError } =
        await admin
          .from("product_variants")
          .select("id, label")
          .eq("product_id", id);

      if (existingVariantsError) {
        return NextResponse.json(
          { error: "Unable to update product variants" },
          { status: 500 }
        );
      }

      const wantedLabels = new Set(variants.map((variant) => variant.label));
      const removedIds = (
        (existingVariants as ExistingVariantRow[] | null) ?? []
      )
        .filter((variant) => !wantedLabels.has(variant.label))
        .map((variant) => variant.id);

      if (removedIds.length > 0) {
        const { error: deleteError } = await admin
          .from("product_variants")
          .delete()
          .in("id", removedIds);

        if (deleteError) {
          return NextResponse.json(
            { error: "Unable to update product variants" },
            { status: 500 }
          );
        }
      }

      if (variants.length > 0) {
        const { error: upsertError } = await admin
          .from("product_variants")
          .upsert(
            variants.map((variant) => ({
              product_id: id,
              label: variant.label,
              price: variant.price,
              stock: variant.stock,
              sort_order: variant.sort_order,
              is_default: variant.is_default,
            })),
            { onConflict: "product_id,label" }
          );

        if (upsertError) {
          return NextResponse.json(
            { error: "Unable to update product variants" },
            { status: 500 }
          );
        }
      }
    }

    // Keep products.price/stock in sync with the variants whenever the product
    // has variants (also covers PATCHes that did not include `variants`).
    // Products without variants simply keep the price/stock from the payload.
    const { data: currentVariants } = await admin
      .from("product_variants")
      .select("price, stock, sort_order, is_default")
      .eq("product_id", id);

    const variantRows = (currentVariants as VariantPricingRow[] | null) ?? [];
    if (variantRows.length > 0) {
      const defaultVariant = [...variantRows].sort(
        (a, b) =>
          Number(b.is_default) - Number(a.is_default) ||
          a.sort_order - b.sort_order
      )[0];
      const totalStock = variantRows.reduce(
        (sum, variant) => sum + variant.stock,
        0
      );

      await admin
        .from("products")
        .update({ price: defaultVariant.price, stock: totalStock })
        .eq("id", id);
    }

    const { data: product, error: fetchError } = await admin
      .from("products")
      .select(PRODUCT_SELECT)
      .eq("id", id)
      .maybeSingle();

    if (fetchError) {
      return NextResponse.json(
        { error: "Unable to update product" },
        { status: 500 }
      );
    }

    if (!product) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 });
    }

    revalidateTag(CATALOGUE_TAG);
    await logAdminAction({
      adminEmail: user.email ?? "",
      action: "product.update",
      entity: "product",
      entityId: id,
      details: {
        fields: Object.keys(updates),
        variantsUpdated: variantsProvided,
      },
    });
    return NextResponse.json({ product: withSortedVariants(product) });
  } catch {
    return NextResponse.json(
      { error: "Invalid request body" },
      { status: 400 }
    );
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { user, errorResponse } = await requireAdmin(request);
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  if (!uuidSchema.safeParse(id).success) {
    return NextResponse.json({ error: "Invalid product ID" }, { status: 400 });
  }

  const admin = createAdminClient();
  const { data, error } = await admin
    .from("products")
    .delete()
    .eq("id", id)
    .select("id")
    .maybeSingle();

  if (error) {
    if (error.code === "23503") {
      return NextResponse.json(
        { error: "Cannot delete a product referenced by existing orders" },
        { status: 409 }
      );
    }
    return NextResponse.json(
      { error: "Unable to delete product" },
      { status: 500 }
    );
  }

  if (!data) {
    return NextResponse.json({ error: "Product not found" }, { status: 404 });
  }

  revalidateTag(CATALOGUE_TAG);
  await logAdminAction({
    adminEmail: user.email ?? "",
    action: "product.delete",
    entity: "product",
    entityId: data.id,
  });
  return NextResponse.json({ ok: true, id: data.id });
}
