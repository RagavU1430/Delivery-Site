import { NextResponse } from "next/server";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendAdminInviteEmail } from "@/lib/utils/email";
import { requireAdmin } from "../_auth";

const inviteSchema = z.object({
  email: z.string().trim().email("Enter a valid email address").toLowerCase(),
});

export async function GET() {
  const { errorResponse } = await requireAdmin();
  if (errorResponse) return errorResponse;

  const ownerEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase() || null;
  const admin = createAdminClient();
  const { data, error } = await admin
    .from("admins")
    .select("id, email, invited_by, created_at")
    .order("created_at", { ascending: true });

  const invitedAdmins =
    error || !data
      ? []
      : data.map((row) => ({
          id: row.id as string,
          email: row.email as string,
          isOwner: ownerEmail === (row.email as string).toLowerCase(),
          invitedBy: (row.invited_by as string | null) ?? null,
          createdAt: row.created_at as string,
        }));

  const admins = ownerEmail
    ? [
        {
          id: "owner",
          email: ownerEmail,
          isOwner: true,
          invitedBy: null,
          createdAt: null,
        },
        ...invitedAdmins.filter((a) => a.email.toLowerCase() !== ownerEmail),
      ]
    : invitedAdmins;

  return NextResponse.json({ admins });
}

export async function POST(request: Request) {
  const { user, errorResponse } = await requireAdmin();
  if (errorResponse || !user) return errorResponse;

  const body = await request.json().catch(() => null);
  const parsed = inviteSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid email" },
      { status: 400 }
    );
  }

  const email = parsed.data.email;
  const ownerEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  if (ownerEmail && email === ownerEmail) {
    return NextResponse.json(
      { error: "This email is already the primary admin." },
      { status: 400 }
    );
  }

  const admin = createAdminClient();
  const { error } = await admin.from("admins").upsert(
    {
      email,
      invited_by: user.email ?? null,
    },
    { onConflict: "email" }
  );

  if (error) {
    return NextResponse.json(
      {
        error:
          error.code === "PGRST205"
            ? "Run the public.admins SQL from supabase/schema.sql first."
            : "Unable to add admin.",
      },
      { status: 500 }
    );
  }

  let emailSent = true;
  try {
    await sendAdminInviteEmail({
      to: email,
      invitedBy: user.email ?? "Sirunalli Admin",
    });
  } catch {
    emailSent = false;
  }

  return NextResponse.json({
    ok: true,
    emailSent,
    message: emailSent
      ? `Admin added and invitation email sent to ${email}.`
      : `Admin added (${email}), but invitation email could not be sent.`,
  });
}

export async function DELETE(request: Request) {
  const { errorResponse } = await requireAdmin();
  if (errorResponse) return errorResponse;

  const body = await request.json().catch(() => null);
  const parsed = inviteSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid email" }, { status: 400 });
  }

  const email = parsed.data.email;
  const ownerEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  if (ownerEmail && email === ownerEmail) {
    return NextResponse.json(
      { error: "Cannot remove the primary owner admin." },
      { status: 400 }
    );
  }

  const admin = createAdminClient();
  const { error } = await admin.from("admins").delete().eq("email", email);
  if (error) {
    return NextResponse.json(
      { error: "Unable to remove admin." },
      { status: 500 }
    );
  }

  return NextResponse.json({ ok: true });
}
