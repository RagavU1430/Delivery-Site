import { NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { z } from "zod";
import {
  normalizeStorefrontSettings,
  SETTINGS_TAG,
  STOREFRONT_SETTINGS_KEY,
} from "@/lib/settings";
import { logAdminAction } from "@/lib/admin/audit";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireAdmin } from "../_auth";

const storefrontSettingsSchema = z.object({
  announcementEnabled: z.boolean(),
  announcement: z.string().trim().max(160),
  heroEyebrow: z.string().trim().max(60),
  heroTitle: z.string().trim().min(1, "Hero title is required").max(80),
  heroSubtitle: z.string().trim().max(240),
  heroCtaLabel: z.string().trim().min(1, "Button label is required").max(40),
  heroCtaHref: z
    .string()
    .trim()
    .max(120)
    .refine(
      (value) =>
        value.startsWith("/") &&
        !value.startsWith("//") &&
        !value.includes("\\"),
      "Link must be an internal path starting with /"
    ),
  featuredProductIds: z
    .array(z.string().uuid())
    .max(8, "Pick up to 8 featured products"),
  footerNote: z.string().trim().max(160),
});

export async function GET() {
  const { errorResponse } = await requireAdmin();
  if (errorResponse) return errorResponse;

  try {
    const admin = createAdminClient();
    const { data, error } = await admin
      .from("site_settings")
      .select("value")
      .eq("key", STOREFRONT_SETTINGS_KEY)
      .maybeSingle();

    if (error) {
      return NextResponse.json(
        { error: "Unable to load storefront settings" },
        { status: 500 }
      );
    }

    return NextResponse.json({
      settings: normalizeStorefrontSettings(data?.value ?? {}),
    });
  } catch {
    return NextResponse.json(
      { error: "Unable to load storefront settings" },
      { status: 500 }
    );
  }
}

export async function PUT(request: Request) {
  const { user, errorResponse } = await requireAdmin(request);
  if (errorResponse) return errorResponse;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid request body" },
      { status: 400 }
    );
  }

  const parsed = storefrontSettingsSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid storefront settings" },
      { status: 400 }
    );
  }

  const settings = normalizeStorefrontSettings(parsed.data);

  try {
    const admin = createAdminClient();
    const { error } = await admin.from("site_settings").upsert(
      {
        key: STOREFRONT_SETTINGS_KEY,
        value: settings,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "key" }
    );

    if (error) {
      return NextResponse.json(
        { error: "Unable to save storefront settings" },
        { status: 500 }
      );
    }
  } catch {
    return NextResponse.json(
      { error: "Unable to save storefront settings" },
      { status: 500 }
    );
  }

  revalidateTag(SETTINGS_TAG);
  await logAdminAction({
    adminEmail: user.email ?? "",
    action: "storefront.update",
    entity: "site_settings",
    entityId: STOREFRONT_SETTINGS_KEY,
  });

  return NextResponse.json({ settings });
}
