import { NextResponse } from "next/server";
import { z } from "zod";
import { logAdminAction } from "@/lib/admin/audit";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireAdmin } from "../../_auth";

const uuidSchema = z.string().uuid("Invalid feedback ID");

const updateFeedbackSchema = z.object({
  status: z.enum(["new", "read", "archived"]),
  adminNote: z.string().trim().max(1000).nullable().optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { user, errorResponse } = await requireAdmin(request);
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  if (!uuidSchema.safeParse(id).success) {
    return NextResponse.json({ error: "Invalid feedback ID" }, { status: 400 });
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

  const parsed = updateFeedbackSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid feedback update" },
      { status: 400 }
    );
  }

  const { status, adminNote } = parsed.data;

  try {
    const admin = createAdminClient();
    const { data, error } = await admin
      .from("feedback")
      .update({
        status,
        ...(adminNote !== undefined ? { admin_note: adminNote || null } : {}),
      })
      .eq("id", id)
      .select("*")
      .maybeSingle();

    if (error) {
      console.error("Failed to update feedback:", error);
      return NextResponse.json(
        { error: "Unable to update feedback" },
        { status: 500 }
      );
    }

    if (!data) {
      return NextResponse.json(
        { error: "Feedback not found" },
        { status: 404 }
      );
    }

    await logAdminAction({
      adminEmail: user.email ?? "",
      action: "feedback.update",
      entity: "feedback",
      entityId: id,
      details: { status },
    });

    return NextResponse.json({ feedback: data });
  } catch (error) {
    console.error("Unexpected error updating feedback:", error);
    return NextResponse.json(
      { error: "Unable to update feedback" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { user, errorResponse } = await requireAdmin(request);
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  if (!uuidSchema.safeParse(id).success) {
    return NextResponse.json({ error: "Invalid feedback ID" }, { status: 400 });
  }

  try {
    const admin = createAdminClient();
    const { data, error } = await admin
      .from("feedback")
      .delete()
      .eq("id", id)
      .select("id")
      .maybeSingle();

    if (error) {
      console.error("Failed to delete feedback:", error);
      return NextResponse.json(
        { error: "Unable to delete feedback" },
        { status: 500 }
      );
    }

    if (!data) {
      return NextResponse.json(
        { error: "Feedback not found" },
        { status: 404 }
      );
    }

    await logAdminAction({
      adminEmail: user.email ?? "",
      action: "feedback.delete",
      entity: "feedback",
      entityId: id,
    });

    return NextResponse.json({ ok: true, id });
  } catch (error) {
    console.error("Unexpected error deleting feedback:", error);
    return NextResponse.json(
      { error: "Unable to delete feedback" },
      { status: 500 }
    );
  }
}
