import { NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { z } from "zod";
import { CATALOGUE_TAG } from "@/lib/catalogue";
import { logAdminAction } from "@/lib/admin/audit";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireAdmin, slugify } from "../_auth";

const createCategorySchema = z.object({
  name: z.string().trim().min(1, "Category name is required").max(80),
  slug: z.string().trim().max(100).optional(),
});

export async function GET() {
  const { errorResponse } = await requireAdmin();
  if (errorResponse) return errorResponse;

  const admin = createAdminClient();
  const { data, error } = await admin
    .from("categories")
    .select("id, name, slug")
    .order("name", { ascending: true });

  if (error) {
    return NextResponse.json(
      { error: "Unable to load categories" },
      { status: 500 }
    );
  }

  return NextResponse.json({ categories: data ?? [] });
}

export async function POST(request: Request) {
  const { user, errorResponse } = await requireAdmin(request);
  if (errorResponse) return errorResponse;

  try {
    const body = await request.json();
    const parsed = createCategorySchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid category data" },
        { status: 400 }
      );
    }

    const { name } = parsed.data;
    const rawSlug =
      parsed.data.slug && parsed.data.slug.length > 0 ? parsed.data.slug : name;
    const slug = slugify(rawSlug) || `category-${Date.now().toString(36)}`;

    const admin = createAdminClient();
    const { data, error } = await admin
      .from("categories")
      .insert({ name, slug })
      .select("id, name, slug")
      .single();

    if (error) {
      if (error.code === "23505") {
        return NextResponse.json(
          { error: "A category with this name or slug already exists" },
          { status: 409 }
        );
      }
      return NextResponse.json(
        { error: "Unable to create category" },
        { status: 500 }
      );
    }

    revalidateTag(CATALOGUE_TAG);
    await logAdminAction({
      adminEmail: user.email ?? "",
      action: "category.create",
      entity: "category",
      entityId: data.id,
      details: { name, slug },
    });
    return NextResponse.json({ category: data }, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: "Invalid request body" },
      { status: 400 }
    );
  }
}
