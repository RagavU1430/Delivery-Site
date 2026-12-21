import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { forgotPasswordEmailSchema } from "@/lib/validations/auth";
import { generateOtp, hashOtp } from "@/lib/utils/crypto";
import { sendOtpEmail } from "@/lib/utils/email";
import { checkRateLimit, getClientIp } from "@/lib/utils/rate-limit";

const GENERIC_MESSAGE = "If this email is registered, an OTP has been sent";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = forgotPasswordEmailSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Enter a valid email address" },
        { status: 400 }
      );
    }

    const { email } = parsed.data;
    const ip = getClientIp(request);

    const ipLimit = await checkRateLimit({
      key: `forgot:ip:${ip}`,
      maxRequests: 15,
      windowSeconds: 900,
    });
    if (!ipLimit.allowed) {
      return NextResponse.json(
        { error: "Too many requests. Please try again later." },
        { status: 429 }
      );
    }

    const emailLimit = await checkRateLimit({
      key: `forgot:email:${email}`,
      maxRequests: 5,
      windowSeconds: 900,
    });
    if (!emailLimit.allowed) {
      return NextResponse.json({ ok: true, message: GENERIC_MESSAGE });
    }

    const admin = createAdminClient();
    const { data: profile } = await admin
      .from("profiles")
      .select("id")
      .eq("email", email)
      .maybeSingle();

    if (profile) {
      const otp = generateOtp();
      const otpHash = hashOtp(email, "reset", otp);
      const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();

      await admin.from("otp_codes").upsert(
        {
          email,
          purpose: "reset",
          otp_hash: otpHash,
          attempts: 0,
          max_attempts: 5,
          used: false,
          payload: { userId: profile.id },
          expires_at: expiresAt,
          last_sent_at: new Date().toISOString(),
        },
        { onConflict: "email,purpose" }
      );

      await sendOtpEmail({ to: email, otp, purpose: "reset" });
    }

    return NextResponse.json({ ok: true, message: GENERIC_MESSAGE });
  } catch {
    return NextResponse.json(
      { error: "Something went wrong. Please try again." },
      { status: 500 }
    );
  }
}
