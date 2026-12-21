import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireAdmin } from "../_auth";

const FEEDBACK_STATUSES = ["new", "read", "archived"] as const;
type FeedbackStatusFilter = (typeof FEEDBACK_STATUSES)[number];

function isFeedbackStatus(value: string): value is FeedbackStatusFilter {
  return (FEEDBACK_STATUSES as readonly string[]).includes(value);
}

export async function GET(request: Request) {
  const { errorResponse } = await requireAdmin();
  if (errorResponse) return errorResponse;

  const statusParam = new URL(request.url).searchParams.get("status");
  if (statusParam !== null && !isFeedbackStatus(statusParam)) {
    return NextResponse.json({ error: "Invalid status filter" }, { status: 400 });
  }

  try {
    const admin = createAdminClient();
    let query = admin
      .from("feedback")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(200);

    if (statusParam !== null && isFeedbackStatus(statusParam)) {
      query = query.eq("status", statusParam);
    }

    const { data, error } = await query;

    if (error) {
      console.error("Failed to load feedback:", error);
      return NextResponse.json(
        { error: "Unable to load feedback" },
        { status: 500 }
      );
    }

    return NextResponse.json({ feedback: data ?? [] });
  } catch (error) {
    console.error("Unexpected error loading feedback:", error);
    return NextResponse.json(
      { error: "Unable to load feedback" },
      { status: 500 }
    );
  }
}
