import { NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { z } from "zod";
import { CATALOGUE_TAG } from "@/lib/catalogue";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { checkRateLimit, getClientIp } from "@/lib/utils/rate-limit";
import { checkoutSchema } from "@/lib/validations/checkout";

const orderRequestSchema = checkoutSchema.extend({
  items: z
    .array(
      z.object({
        productId: z.string().uuid(),
        variantId: z.string().uuid().nullable().optional(),
        quantity: z.number().int().min(1).max(50),
      })
    )
    .min(1, "Your cart is empty"),
});

const MAX_QUANTITY_PER_ITEM = 50;
const FREE_DELIVERY_THRESHOLD = 499;
const DELIVERY_FEE = 49;

const VARIANT_COLUMNS =
  "id, product_id, label, price, stock, sort_order, is_default";

interface ProductRow {
  id: string;
  name: string;
  price: number;
  stock: number;
}

interface VariantRow {
  id: string;
  product_id: string;
  label: string;
  price: number;
  stock: number;
  sort_order: number;
  is_default: boolean;
}

interface ResolvedLine {
  productId: string;
  productName: string;
  variantId: string | null;
  variantLabel: string | null;
  unitPrice: number;
  stock: number;
  quantity: number;
}

type StockAdjustment =
  | { kind: "variant"; id: string; prevStock: number }
  | { kind: "product"; id: string; prevStock: number };

function lineDisplayName(line: {
  productName: string;
  variantLabel: string | null;
}): string {
  return line.variantLabel
    ? `${line.productName} (${line.variantLabel})`
    : line.productName;
}

function pickDefaultVariant(variants: VariantRow[]): VariantRow | null {
  if (variants.length === 0) return null;
  return (
    [...variants].sort(
      (a, b) =>
        Number(b.is_default) - Number(a.is_default) ||
        a.sort_order - b.sort_order
    )[0] ?? null
  );
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = orderRequestSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid billing details" },
        { status: 400 }
      );
    }

    const {
      fullName,
      mobile,
      addressLine,
      city,
      state,
      pincode,
      paymentMethod,
      items: rawItems,
    } = parsed.data;

    const ip = getClientIp(request);
    const ipLimit = await checkRateLimit({
      key: `orders:ip:${ip}`,
      maxRequests: 15,
      windowSeconds: 900,
    });
    if (!ipLimit.allowed) {
      return NextResponse.json(
        { error: "Too many orders placed. Please try again later." },
        { status: 429 }
      );
    }

    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    const admin = createAdminClient();
    const productIds = Array.from(
      new Set(rawItems.map((item) => item.productId))
    );
    const explicitVariantIds = Array.from(
      new Set(
        rawItems
          .map((item) => item.variantId)
          .filter((id): id is string => Boolean(id))
      )
    );
    // Items sent without a variantId resolve to the product's default variant,
    // so load every variant of those products up front.
    const defaultLookupProductIds = Array.from(
      new Set(
        rawItems
          .filter((item) => !item.variantId)
          .map((item) => item.productId)
      )
    );

    const [productsRes, explicitVariantsRes, defaultCandidatesRes] =
      await Promise.all([
        admin.from("products").select("id, name, price, stock").in("id", productIds),
        explicitVariantIds.length > 0
          ? admin
              .from("product_variants")
              .select(VARIANT_COLUMNS)
              .in("id", explicitVariantIds)
          : Promise.resolve({ data: [] as VariantRow[], error: null }),
        defaultLookupProductIds.length > 0
          ? admin
              .from("product_variants")
              .select(VARIANT_COLUMNS)
              .in("product_id", defaultLookupProductIds)
          : Promise.resolve({ data: [] as VariantRow[], error: null }),
      ]);

    const isMissingVariantsTable = (error: { code?: string; message?: string } | null) =>
      Boolean(
        error &&
          (error.code === "PGRST205" ||
            error.code === "42P01" ||
            error.message?.includes("product_variants"))
      );

    const dbProducts = (productsRes.data as ProductRow[] | null) ?? [];
    if (
      productsRes.error ||
      (explicitVariantsRes.error && !isMissingVariantsTable(explicitVariantsRes.error)) ||
      (defaultCandidatesRes.error && !isMissingVariantsTable(defaultCandidatesRes.error)) ||
      dbProducts.length === 0
    ) {
      return NextResponse.json(
        { error: "Unable to verify products in your cart." },
        { status: 400 }
      );
    }

    const productMap = new Map(dbProducts.map((p) => [p.id, p]));
    const explicitVariantMap = new Map(
      ((explicitVariantsRes.data as VariantRow[] | null) ?? []).map((v) => [
        v.id,
        v,
      ])
    );
    const variantsByProduct = new Map<string, VariantRow[]>();
    for (const variant of (defaultCandidatesRes.data as VariantRow[] | null) ??
      []) {
      const list = variantsByProduct.get(variant.product_id) ?? [];
      list.push(variant);
      variantsByProduct.set(variant.product_id, list);
    }

    // Resolve each requested line to an inventory source (a specific variant,
    // or the product itself when it has no variants) and merge duplicates.
    const lineMap = new Map<string, ResolvedLine>();

    for (const item of rawItems) {
      const product = productMap.get(item.productId);
      if (!product) {
        return NextResponse.json(
          { error: "One or more products are no longer available." },
          { status: 400 }
        );
      }

      let variantId: string | null = null;
      let variantLabel: string | null = null;
      let unitPrice = product.price;
      let stock = product.stock;

      if (item.variantId) {
        const variant = explicitVariantMap.get(item.variantId);
        if (!variant || variant.product_id !== product.id) {
          return NextResponse.json(
            {
              error: `${product.name}: the selected pack is no longer available. Please refresh your cart and try again.`,
            },
            { status: 400 }
          );
        }
        variantId = variant.id;
        variantLabel = variant.label;
        unitPrice = variant.price;
        stock = variant.stock;
      } else {
        const defaultVariant = pickDefaultVariant(
          variantsByProduct.get(product.id) ?? []
        );
        if (defaultVariant) {
          variantId = defaultVariant.id;
          variantLabel = defaultVariant.label;
          unitPrice = defaultVariant.price;
          stock = defaultVariant.stock;
        }
      }

      const sourceKey = variantId
        ? `variant:${variantId}`
        : `product:${product.id}`;
      const existing = lineMap.get(sourceKey);
      const nextQuantity = (existing?.quantity ?? 0) + item.quantity;
      if (nextQuantity > MAX_QUANTITY_PER_ITEM) {
        return NextResponse.json(
          { error: "Quantity per product cannot exceed 50." },
          { status: 400 }
        );
      }

      if (existing) {
        existing.quantity = nextQuantity;
      } else {
        lineMap.set(sourceKey, {
          productId: product.id,
          productName: product.name,
          variantId,
          variantLabel,
          unitPrice,
          stock,
          quantity: item.quantity,
        });
      }
    }

    const lines = Array.from(lineMap.values());
    let subtotal = 0;

    for (const line of lines) {
      if (line.stock < line.quantity) {
        return NextResponse.json(
          {
            error: `${lineDisplayName(line)} has only ${line.stock} left in stock.`,
          },
          { status: 400 }
        );
      }
      subtotal += line.unitPrice * line.quantity;
    }

    const deliveryFee = subtotal >= FREE_DELIVERY_THRESHOLD ? 0 : DELIVERY_FEE;
    const total = subtotal + deliveryFee;

    // Atomically decrement stock where sufficient quantity remains
    const adjustments: StockAdjustment[] = [];
    const rollbackStock = async () => {
      await Promise.all(
        adjustments.map((adjustment) =>
          adjustment.kind === "variant"
            ? admin
                .from("product_variants")
                .update({ stock: adjustment.prevStock })
                .eq("id", adjustment.id)
            : admin
                .from("products")
                .update({ stock: adjustment.prevStock })
                .eq("id", adjustment.id)
        )
      );
    };

    for (const line of lines) {
      if (line.variantId) {
        const { data: updatedVariant } = await admin
          .from("product_variants")
          .update({ stock: line.stock - line.quantity })
          .eq("id", line.variantId)
          .gte("stock", line.quantity)
          .eq("stock", line.stock)
          .select("id")
          .maybeSingle();

        if (!updatedVariant) {
          await rollbackStock();
          return NextResponse.json(
            {
              error: `${lineDisplayName(line)} stock changed. Please refresh your cart and try again.`,
            },
            { status: 409 }
          );
        }
        adjustments.push({
          kind: "variant",
          id: line.variantId,
          prevStock: line.stock,
        });
      } else {
        const { data: updatedProduct } = await admin
          .from("products")
          .update({ stock: line.stock - line.quantity })
          .eq("id", line.productId)
          .gte("stock", line.quantity)
          .eq("stock", line.stock)
          .select("id")
          .maybeSingle();

        if (!updatedProduct) {
          await rollbackStock();
          return NextResponse.json(
            {
              error: `${lineDisplayName(line)} stock changed. Please refresh your cart and try again.`,
            },
            { status: 409 }
          );
        }
        adjustments.push({
          kind: "product",
          id: line.productId,
          prevStock: line.stock,
        });
      }
    }

    const { data: order, error: orderError } = await admin
      .from("orders")
      .insert({
        user_id: user?.id ?? null,
        full_name: fullName,
        mobile: `+91${mobile}`,
        address_line: addressLine,
        city,
        state,
        pincode,
        payment_method: paymentMethod,
        subtotal,
        delivery_fee: deliveryFee,
        total,
        status: "placed",
      })
      .select("id")
      .single();

    if (orderError || !order) {
      await rollbackStock();
      return NextResponse.json(
        { error: "Unable to place order. Please try again." },
        { status: 500 }
      );
    }

    const hasVariants = lines.some((line) => line.variantId !== null);
    const orderItems = lines.map((line) =>
      hasVariants
        ? {
            order_id: order.id,
            product_id: line.productId,
            variant_id: line.variantId,
            variant_label: line.variantLabel,
            product_name: line.productName,
            unit_price: line.unitPrice,
            quantity: line.quantity,
          }
        : {
            order_id: order.id,
            product_id: line.productId,
            product_name: line.productName,
            unit_price: line.unitPrice,
            quantity: line.quantity,
          }
    );

    const { error: orderItemsError } = await admin
      .from("order_items")
      .insert(orderItems);

    if (orderItemsError) {
      await admin.from("orders").delete().eq("id", order.id);
      await rollbackStock();
      return NextResponse.json(
        { error: "Unable to save order items. Please try again." },
        { status: 500 }
      );
    }

    // Keep the product-level price/stock mirroring the variants for every
    // product that had variant stock deducted: price follows the default pack
    // and stock is the sum across all packs of that product.
    const variantTouchedProductIds = Array.from(
      new Set(
        lines
          .filter((line) => line.variantId !== null)
          .map((line) => line.productId)
      )
    );

    for (const productId of variantTouchedProductIds) {
      const { data: productVariants } = await admin
        .from("product_variants")
        .select("price, stock, sort_order, is_default")
        .eq("product_id", productId);

      const variants = (productVariants as VariantRow[] | null) ?? [];
      if (variants.length === 0) continue;

      const totalStock = variants.reduce((sum, v) => sum + v.stock, 0);
      const defaultVariant = [...variants].sort(
        (a, b) =>
          Number(b.is_default) - Number(a.is_default) ||
          a.sort_order - b.sort_order
      )[0];

      await admin
        .from("products")
        .update(
          defaultVariant
            ? { stock: totalStock, price: defaultVariant.price }
            : { stock: totalStock }
        )
        .eq("id", productId);
    }

    revalidateTag(CATALOGUE_TAG);

    return NextResponse.json({
      ok: true,
      orderId: order.id,
      total,
    });
  } catch {
    return NextResponse.json(
      { error: "Something went wrong. Please try again." },
      { status: 500 }
    );
  }
}
