import { NextResponse } from "next/server";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { decryptText, verifyOtpHash } from "@/lib/utils/crypto";
import { checkRateLimit, getClientIp } from "@/lib/utils/rate-limit";

const verifySchema = z.object({
  email: z.string().trim().email().toLowerCase(),
  otp: z.string().regex(/^\d{6}$/, "Enter a valid 6-digit OTP"),
  purpose: z.enum(["signup", "reset"]).default("signup"),
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = verifySchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid input" },
        { status: 400 }
      );
    }

    const { email, otp, purpose } = parsed.data;
    const ip = getClientIp(request);

    const ipLimit = await checkRateLimit({
      key: `verify:ip:${ip}`,
      maxRequests: 25,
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
      .eq("purpose", purpose)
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

    const isValid = verifyOtpHash(email, purpose, otp, record.otp_hash);

    if (!isValid) {
      const nextAttempts = record.attempts + 1;
      await admin
        .from("otp_codes")
        .update({ attempts: nextAttempts })
        .eq("id", record.id)
        .eq("used", false)
        .eq("attempts", record.attempts);

      const remaining = Math.max(0, record.max_attempts - nextAttempts);
      if (remaining <= 0) {
        return NextResponse.json(
          { error: "Too many wrong attempts. Please request a new OTP." },
          { status: 400 }
        );
      }

      return NextResponse.json(
        {
          error: `Incorrect OTP. ${remaining} ${
            remaining === 1 ? "attempt" : "attempts"
          } remaining.`,
        },
        { status: 400 }
      );
    }

    // For reset flow, just confirm OTP is valid without marking used until password is submitted
    if (purpose === "reset") {
      return NextResponse.json({ ok: true });
    }

    // Signup flow: atomically claim OTP before creating auth user to prevent double-use races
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

    const payload = record.payload as {
      fullName: string;
      mobile: string;
      encryptedPassword: string;
    } | null;

    if (!payload?.encryptedPassword) {
      return NextResponse.json(
        { error: "Signup session expired. Please sign up again." },
        { status: 400 }
      );
    }

    const password = decryptText(payload.encryptedPassword);

    const { data: createdUser, error: createError } =
      await admin.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: {
          full_name: payload.fullName,
          mobile: payload.mobile,
        },
      });

    if (createError || !createdUser.user) {
      return NextResponse.json(
        { error: "Unable to create account. Please try again." },
        { status: 400 }
      );
    }

    const { error: profileError } = await admin.from("profiles").insert({
      id: createdUser.user.id,
      full_name: payload.fullName,
      email,
      mobile: payload.mobile,
    });

    if (profileError) {
      await admin.auth.admin.deleteUser(createdUser.user.id);
      return NextResponse.json(
        { error: "Unable to save profile. Please try again." },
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
