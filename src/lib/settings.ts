import { unstable_cache } from "next/cache";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import type { StorefrontSettings } from "@/types/database";

export const SETTINGS_TAG = "site-settings";
export const STOREFRONT_SETTINGS_KEY = "storefront";

export const DEFAULT_STOREFRONT_SETTINGS: StorefrontSettings = {
  announcementEnabled: true,
  announcement: "Free delivery on orders over ₹499 · Made fresh in small batches",
  heroEyebrow: "Homemade in Tamil Nadu",
  heroTitle: "Small-batch pickles, snacks & podis",
  heroSubtitle:
    "Handmade in a home kitchen with family recipes, packed with care and delivered across India.",
  heroCtaLabel: "Shop all products",
  heroCtaHref: "/products",
  featuredProductIds: [],
  footerNote: "Made in small batches, always.",
};

function cleanString(value: unknown, fallback: string, maxLength: number): string {
  if (typeof value !== "string") return fallback;
  const trimmed = value.trim().slice(0, maxLength);
  return trimmed || fallback;
}

function isSafeInternalHref(value: string): boolean {
  return value.startsWith("/") && !value.startsWith("//") && !value.includes("\\");
}

/**
 * Normalise anything read from the database (or sent by an admin) into a safe,
 * fully populated storefront settings object.
 */
export function normalizeStorefrontSettings(raw: unknown): StorefrontSettings {
  const source =
    raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};

  const announcementEnabled =
    typeof source.announcementEnabled === "boolean"
      ? source.announcementEnabled
      : DEFAULT_STOREFRONT_SETTINGS.announcementEnabled;

  const announcement =
    typeof source.announcement === "string"
      ? source.announcement.trim().slice(0, 160)
      : DEFAULT_STOREFRONT_SETTINGS.announcement;

  const heroCtaLabel = cleanString(
    source.heroCtaLabel,
    DEFAULT_STOREFRONT_SETTINGS.heroCtaLabel,
    40
  );
  const rawHref = cleanString(
    source.heroCtaHref,
    DEFAULT_STOREFRONT_SETTINGS.heroCtaHref,
    120
  );
  const heroCtaHref = isSafeInternalHref(rawHref)
    ? rawHref
    : DEFAULT_STOREFRONT_SETTINGS.heroCtaHref;

  const featuredCandidate = Array.isArray(source.featuredProductIds)
    ? source.featuredProductIds.filter(
        (id): id is string => typeof id === "string" && id.trim().length > 0
      )
    : [];

  const featuredProductIds = Array.from(
    new Set(featuredCandidate.map((id) => id.trim()))
  ).slice(0, 8);

  return {
    announcementEnabled,
    announcement,
    heroEyebrow: cleanString(
      source.heroEyebrow,
      DEFAULT_STOREFRONT_SETTINGS.heroEyebrow,
      60
    ),
    heroTitle: cleanString(
      source.heroTitle,
      DEFAULT_STOREFRONT_SETTINGS.heroTitle,
      80
    ),
    heroSubtitle: cleanString(
      source.heroSubtitle,
      DEFAULT_STOREFRONT_SETTINGS.heroSubtitle,
      240
    ),
    heroCtaLabel,
    heroCtaHref,
    featuredProductIds,
    footerNote: cleanString(
      source.footerNote,
      DEFAULT_STOREFRONT_SETTINGS.footerNote,
      160
    ),
  };
}

/**
 * Public storefront content, cached under SETTINGS_TAG so admin saves show up
 * immediately after revalidateTag().
 */
export const getCachedStorefrontSettings = unstable_cache(
  async (): Promise<StorefrontSettings> => {
    try {
      const supabase = createSupabaseClient(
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

      const { data, error } = await supabase
        .from("site_settings")
        .select("value")
        .eq("key", STOREFRONT_SETTINGS_KEY)
        .maybeSingle();

      if (error || !data) return DEFAULT_STOREFRONT_SETTINGS;
      return normalizeStorefrontSettings(data.value);
    } catch {
      return DEFAULT_STOREFRONT_SETTINGS;
    }
  },
  ["storefront-settings"],
  { revalidate: 300, tags: [SETTINGS_TAG] }
);
