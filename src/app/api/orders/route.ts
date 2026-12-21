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
        quantity: z.number().int().min(1).max(50),
      })
    )
    .min(1, "Your cart is empty"),
});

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

    // Aggregate duplicate productId entries before stock validation
    const qtyByProduct = new Map<string, number>();
    for (const item of rawItems) {
      const nextQty = (qtyByProduct.get(item.productId) ?? 0) + item.quantity;
      if (nextQty > 50) {
        return NextResponse.json(
          { error: "Quantity per product cannot exceed 50." },
          { status: 400 }
        );
      }
      qtyByProduct.set(item.productId, nextQty);
    }
    const items = Array.from(qtyByProduct.entries()).map(([productId, quantity]) => ({
      productId,
      quantity,
    }));

    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    const admin = createAdminClient();
    const productIds = items.map((i) => i.productId);

    const { data: dbProducts, error: productsError } = await admin
      .from("products")
      .select("id, name, price, stock")
      .in("id", productIds);

    if (productsError || !dbProducts || dbProducts.length === 0) {
      return NextResponse.json(
        { error: "Unable to verify products in your cart." },
        { status: 400 }
      );
    }

    const productMap = new Map(dbProducts.map((p) => [p.id, p]));
    let subtotal = 0;

    for (const item of items) {
      const product = productMap.get(item.productId);
      if (!product) {
        return NextResponse.json(
          { error: "One or more products are no longer available." },
          { status: 400 }
        );
      }
      if (product.stock < item.quantity) {
        return NextResponse.json(
          { error: `${product.name} has only ${product.stock} left in stock.` },
          { status: 400 }
        );
      }
      subtotal += product.price * item.quantity;
    }

    const deliveryFee = subtotal >= 499 ? 0 : 49;
    const total = subtotal + deliveryFee;

    // Atomically decrement stock where sufficient quantity remains
    const decremented: Array<{ id: string; quantity: number; prevStock: number }> = [];
    for (const item of items) {
      const product = productMap.get(item.productId)!;
      const { data: updatedProduct } = await admin
        .from("products")
        .update({ stock: product.stock - item.quantity })
        .eq("id", product.id)
        .gte("stock", item.quantity)
        .eq("stock", product.stock)
        .select("id")
        .maybeSingle();

      if (!updatedProduct) {
        // Roll back previously decremented items in this request
        await Promise.all(
          decremented.map((d) =>
            admin.from("products").update({ stock: d.prevStock }).eq("id", d.id)
          )
        );
        return NextResponse.json(
          { error: `${product.name} stock changed. Please refresh your cart and try again.` },
          { status: 409 }
        );
      }
      decremented.push({ id: product.id, quantity: item.quantity, prevStock: product.stock });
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
      await Promise.all(
        decremented.map((d) =>
          admin.from("products").update({ stock: d.prevStock }).eq("id", d.id)
        )
      );
      return NextResponse.json(
        { error: "Unable to place order. Please try again." },
        { status: 500 }
      );
    }

    const orderItems = items.map((item) => {
      const product = productMap.get(item.productId)!;
      return {
        order_id: order.id,
        product_id: product.id,
        product_name: product.name,
        unit_price: product.price,
        quantity: item.quantity,
      };
    });

    await admin.from("order_items").insert(orderItems);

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
