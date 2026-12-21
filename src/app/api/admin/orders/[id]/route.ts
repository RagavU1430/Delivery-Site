import { NextResponse } from "next/server";
import { z } from "zod";
import { logAdminAction } from "@/lib/admin/audit";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireAdmin } from "../../_auth";

const uuidSchema = z.string().uuid("Invalid order ID");

const updateOrderStatusSchema = z.object({
  status: z.enum(["placed", "packed", "shipped", "delivered", "cancelled"]),
});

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
    const { data, error } = await admin
      .from("orders")
      .update({ status: parsed.data.status })
      .eq("id", id)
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
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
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
