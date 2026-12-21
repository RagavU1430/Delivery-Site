import { NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { z } from "zod";
import { CATALOGUE_TAG } from "@/lib/catalogue";
import { logAdminAction } from "@/lib/admin/audit";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireAdmin } from "../../_auth";

const uuidSchema = z.string().uuid("Invalid order ID");

const updateOrderStatusSchema = z.object({
  status: z.enum(["placed", "packed", "shipped", "delivered", "cancelled"]),
});

interface OrderItemStockRow {
  product_id: string | null;
  variant_id: string | null;
  quantity: number;
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { user, errorResponse } = await requireAdmin(request);
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  if (!uuidSchema.safeParse(id).success) {
    return NextResponse.json({ error: "Invalid order ID" }, { status: 400 });
  }

  try {
    const body = await request.json();
    const parsed = updateOrderStatusSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid order status" },
        { status: 400 }
      );
    }

    const admin = createAdminClient();
    const { data: existingOrder, error: existingOrderError } = await admin
      .from("orders")
      .select("id, status, order_items(product_id, variant_id, quantity)")
      .eq("id", id)
      .maybeSingle();

    if (existingOrderError) {
      return NextResponse.json(
        { error: "Unable to update order status" },
        { status: 500 }
      );
    }

    if (!existingOrder) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    const isNewCancellation =
      parsed.data.status === "cancelled" && existingOrder.status !== "cancelled";
    const { data, error } = await admin
      .from("orders")
      .update({ status: parsed.data.status })
      .eq("id", id)
      // Only one concurrent request can transition an order to cancelled, so
      // cancelled orders cannot have their inventory restored twice.
      .neq("status", "cancelled")
      .select("id, status")
      .maybeSingle();

    if (error) {
      console.error("Failed to update order status:", error);
      return NextResponse.json(
        { error: "Unable to update order status" },
        { status: 500 }
      );
    }

    if (!data) {
      if (existingOrder.status === "cancelled") {
        return NextResponse.json({ order: { id, status: "cancelled" } });
      }
      return NextResponse.json(
        { error: "Order status changed. Please refresh and try again." },
        { status: 409 }
      );
    }

    if (isNewCancellation) {
      const items =
        (existingOrder.order_items as OrderItemStockRow[] | null) ?? [];
      const restorations = await Promise.all(
        items.map((item) => {
          if (item.variant_id) {
            return admin.rpc("restore_variant_stock", {
              p_variant_id: item.variant_id,
              p_quantity: item.quantity,
            });
          }
          return admin.rpc("restore_product_stock", {
            p_product_id: item.product_id,
            p_quantity: item.quantity,
          });
        })
      );

      if (restorations.some(({ error }) => error)) {
        return NextResponse.json(
          { error: "Order was cancelled, but inventory could not be restored." },
          { status: 500 }
        );
      }
      revalidateTag(CATALOGUE_TAG);
    }

    await logAdminAction({
      adminEmail: user.email ?? "",
      action: "order.status",
      entity: "order",
      entityId: id,
      details: { status: parsed.data.status },
    });

    return NextResponse.json({ order: data });
  } catch {
    return NextResponse.json(
      { error: "Invalid request body" },
      { status: 400 }
    );
  }
}
