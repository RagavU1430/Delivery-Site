import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireAdmin } from "../_auth";

export async function GET() {
  const { errorResponse } = await requireAdmin();
  if (errorResponse) return errorResponse;

  const admin = createAdminClient();
  const { data, error } = await admin
    .from("orders")
    .select(
      "id, user_id, full_name, mobile, address_line, city, state, pincode, payment_method, subtotal, delivery_fee, total, status, created_at, order_items(id, product_id, variant_id, variant_label, product_name, unit_price, quantity)"
    )
    .order("created_at", { ascending: false });

  if (error) {
    return NextResponse.json(
      { error: "Unable to load orders" },
      { status: 500 }
    );
  }

  return NextResponse.json({ orders: data ?? [] });
}
