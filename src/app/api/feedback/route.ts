import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { checkRateLimit } from "@/lib/utils/rate-limit";

const feedbackSchema = z.object({
  rating: z.coerce.number().int().min(1).max(5),
  message: z
    .string()
    .trim()
    .min(5, "Please write a little more (at least 5 characters).")
    .max(1000, "Feedback is too long"),
  orderId: z.string().uuid().nullable().optional(),
});

interface ProfileRow {
  full_name: string | null;
  email: string | null;
}

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const rateLimit = await checkRateLimit({
      key: `feedback:${user.id}`,
      maxRequests: 5,
      windowSeconds: 3600,
    });

    if (!rateLimit.allowed) {
      return NextResponse.json(
        {
          error:
            "You've sent a lot of feedback recently. Please try again later.",
        },
        {
          status: 429,
          headers: { "Retry-After": String(rateLimit.retryAfterSeconds) },
        }
      );
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: "Invalid request body" },
        { status: 400 }
      );
    }

    const parsed = feedbackSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid feedback" },
        { status: 400 }
      );
    }

    const { rating, message, orderId } = parsed.data;

    const { data: profile } = await supabase
      .from("profiles")
      .select("full_name, email")
      .eq("id", user.id)
      .maybeSingle<ProfileRow>();

    const metadataName =
      typeof user.user_metadata?.full_name === "string"
        ? user.user_metadata.full_name.trim()
        : "";

    const name =
      profile?.full_name?.trim() ||
      metadataName ||
      user.email?.split("@")[0] ||
      "Customer";
    const email = profile?.email?.trim() || user.email || "";

    if (orderId) {
      const { data: order } = await supabase
        .from("orders")
        .select("id")
        .eq("id", orderId)
        .eq("user_id", user.id)
        .maybeSingle<{ id: string }>();

      if (!order) {
        return NextResponse.json({ error: "Order not found" }, { status: 400 });
      }
    }

    const { data, error } = await supabase
      .from("feedback")
      .insert({
        user_id: user.id,
        name,
        email,
        order_id: orderId ?? null,
        rating,
        message,
      })
      .select("id, rating, message, status, created_at")
      .single();

    if (error || !data) {
      console.error("Failed to insert feedback:", error);
      return NextResponse.json(
        { error: "Unable to submit feedback" },
        { status: 500 }
      );
    }

    return NextResponse.json({ feedback: data }, { status: 201 });
  } catch (error) {
    console.error("Unexpected error submitting feedback:", error);
    return NextResponse.json(
      { error: "Unable to submit feedback" },
      { status: 500 }
    );
  }
}
