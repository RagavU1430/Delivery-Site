import { NextResponse } from "next/server";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { passwordSchema } from "@/lib/validations/auth";
import { verifyOtpHash } from "@/lib/utils/crypto";
import { checkRateLimit, getClientIp } from "@/lib/utils/rate-limit";

const resetSchema = z
  .object({
    email: z.string().trim().email().toLowerCase(),
    otp: z.string().regex(/^\d{6}$/, "Enter a valid 6-digit OTP"),
    password: passwordSchema,
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = resetSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid input" },
        { status: 400 }
      );
    }

    const { email, otp, password } = parsed.data;
    const ip = getClientIp(request);

    const ipLimit = await checkRateLimit({
      key: `reset:ip:${ip}`,
      maxRequests: 15,
      windowSeconds: 900,
    });
    if (!ipLimit.allowed) {
      return NextResponse.json(
        { error: "Too many requests. Please try again later." },
        { status: 429 }
      );
    }

    const admin = createAdminClient();
    const { data: record } = await admin
      .from("otp_codes")
      .select("*")
      .eq("email", email)
      .eq("purpose", "reset")
      .maybeSingle();

    if (!record || record.used) {
      return NextResponse.json(
        { error: "Invalid or expired OTP. Please request a new one." },
        { status: 400 }
      );
    }

    if (new Date(record.expires_at) < new Date()) {
      return NextResponse.json(
        { error: "OTP has expired. Please request a new one." },
        { status: 400 }
      );
    }

    if (record.attempts >= record.max_attempts) {
      return NextResponse.json(
        { error: "Too many wrong attempts. Please request a new OTP." },
        { status: 400 }
      );
    }

    const isValid = verifyOtpHash(email, "reset", otp, record.otp_hash);
    if (!isValid) {
      await admin
        .from("otp_codes")
        .update({ attempts: record.attempts + 1 })
        .eq("id", record.id)
        .eq("used", false)
        .eq("attempts", record.attempts);

      return NextResponse.json(
        { error: "Incorrect OTP. Please try again." },
        { status: 400 }
      );
    }

    const payload = record.payload as { userId?: string } | null;
    if (!payload?.userId) {
      return NextResponse.json(
        { error: "Unable to reset password. Please try again." },
        { status: 400 }
      );
    }

    const { data: claimed } = await admin
      .from("otp_codes")
      .update({ used: true })
      .eq("id", record.id)
      .eq("used", false)
      .lt("attempts", record.max_attempts)
      .select("id")
      .maybeSingle();

    if (!claimed) {
      return NextResponse.json(
        { error: "Invalid or expired OTP. Please request a new one." },
        { status: 400 }
      );
    }

    const { error: updateError } = await admin.auth.admin.updateUserById(
      payload.userId,
      { password }
    );

    if (updateError) {
      return NextResponse.json(
        { error: "Unable to update password. Please try again." },
        { status: 400 }
      );
    }

    await admin.from("otp_codes").delete().eq("id", record.id);

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json(
      { error: "Something went wrong. Please try again." },
      { status: 500 }
    );
  }
}
