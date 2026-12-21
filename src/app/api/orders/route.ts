import { NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { z } from "zod";
import { CATALOGUE_TAG } from "@/lib/catalogue";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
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
      items,
    } = parsed.data;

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

    // Decrement product stock
    await Promise.all(
      items.map((item) => {
        const product = productMap.get(item.productId)!;
        return admin
          .from("products")
          .update({ stock: Math.max(0, product.stock - item.quantity) })
          .eq("id", product.id);
      })
    );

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
