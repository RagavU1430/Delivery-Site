import { z } from "zod";

export const PRODUCT_SELECT =
  "id, name, slug, price, image_url, stock, category_id, description, maker_story, ingredients, shelf_life, delivery_estimate, created_at, categories(id, name, slug), variants:product_variants(id, label, price, stock, sort_order, is_default)";

export const DETAIL_TEXT_FIELDS = [
  "description",
  "maker_story",
  "ingredients",
  "shelf_life",
  "delivery_estimate",
] as const;

export const productDetailFieldsSchema = {
  description: z.string().max(2000, "Description is too long").optional(),
  maker_story: z.string().max(5000, "Maker's story is too long").optional(),
  ingredients: z.string().max(2000, "Ingredients are too long").optional(),
  shelf_life: z.string().max(500, "Shelf life is too long").optional(),
  delivery_estimate: z
    .string()
    .max(500, "Delivery estimate is too long")
    .optional(),
};

export const variantInputSchema = z.object({
  label: z
    .string()
    .trim()
    .min(1, "Pack variant label is required")
    .max(60, "Pack variant label is too long"),
  price: z.coerce
    .number()
    .int("Pack variant price must be a whole number")
    .min(0, "Pack variant price must be 0 or more"),
  stock: z.coerce
    .number()
    .int("Pack variant stock must be a whole number")
    .min(0, "Pack variant stock must be 0 or more"),
  is_default: z.boolean().optional(),
});

export const variantsSchema = z
  .array(variantInputSchema)
  .max(20, "A product can have at most 20 pack variants")
  .superRefine((variants, ctx) => {
    const seenLabels = new Set<string>();
    const defaultIndexes: number[] = [];

    variants.forEach((variant, index) => {
      const key = variant.label.toLowerCase();
      if (seenLabels.has(key)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `Duplicate pack variant label "${variant.label}"`,
          path: [index, "label"],
        });
      }
      seenLabels.add(key);
      if (variant.is_default) defaultIndexes.push(index);
    });

    if (defaultIndexes.length > 1) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Only one pack variant can be the default",
        path: [defaultIndexes[1], "is_default"],
      });
    }
  });

export type VariantInput = z.infer<typeof variantInputSchema>;

export interface NormalizedVariant {
  label: string;
  price: number;
  stock: number;
  sort_order: number;
  is_default: boolean;
}

export interface ProductVariantRow {
  id: string;
  label: string;
  price: number;
  stock: number;
  sort_order: number;
  is_default: boolean;
}

/**
 * Trims labels, assigns sort order from the payload order and guarantees a
 * single default pack (the first one when none is flagged).
 */
export function normalizeVariantInputs(
  variants: VariantInput[]
): NormalizedVariant[] {
  const normalized: NormalizedVariant[] = variants.map((variant, index) => ({
    label: variant.label.trim(),
    price: variant.price,
    stock: variant.stock,
    sort_order: index,
    is_default: Boolean(variant.is_default),
  }));

  if (normalized.length > 0 && !normalized.some((v) => v.is_default)) {
    normalized[0].is_default = true;
  }

  return normalized;
}

/**
 * Product-level price/stock for a set of variants: price mirrors the default
 * pack, stock is the total across packs. Returns null when there are no
 * variants (the product then uses its own price/stock).
 */
export function deriveProductPricing(
  variants: NormalizedVariant[]
): { price: number; stock: number } | null {
  if (variants.length === 0) return null;
  const defaultVariant =
    variants.find((variant) => variant.is_default) ?? variants[0];
  return {
    price: defaultVariant.price,
    stock: variants.reduce((sum, variant) => sum + variant.stock, 0),
  };
}

export function sortVariantsForAdmin<
  T extends { label: string; sort_order: number },
>(variants: T[] | null | undefined): T[] {
  return [...(variants ?? [])].sort(
    (a, b) => a.sort_order - b.sort_order || a.label.localeCompare(b.label)
  );
}

export function withSortedVariants<
  T extends { variants?: ProductVariantRow[] | null },
>(product: T): Omit<T, "variants"> & { variants: ProductVariantRow[] } {
  return { ...product, variants: sortVariantsForAdmin(product.variants) };
}
