import { NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { z } from "zod";
import { CATALOGUE_TAG } from "@/lib/catalogue";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireAdmin, slugify } from "../../_auth";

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
  })
  .refine((obj) => Object.keys(obj).length > 0, {
    message: "At least one field must be updated",
  });

const PRODUCT_SELECT =
  "id, name, slug, price, image_url, stock, category_id, created_at, categories(id, name, slug)";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { errorResponse } = await requireAdmin();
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

    const updates = { ...parsed.data };
    if (updates.slug) {
      updates.slug = slugify(updates.slug);
    }

    const admin = createAdminClient();
    const { data, error } = await admin
      .from("products")
      .update(updates)
      .eq("id", id)
      .select(PRODUCT_SELECT)
      .maybeSingle();

    if (error) {
      if (error.code === "23505") {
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

    if (!data) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 });
    }

    revalidateTag(CATALOGUE_TAG);
    return NextResponse.json({ product: data });
  } catch {
    return NextResponse.json(
      { error: "Invalid request body" },
      { status: 400 }
    );
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { errorResponse } = await requireAdmin();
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
  return NextResponse.json({ ok: true, id: data.id });
}
