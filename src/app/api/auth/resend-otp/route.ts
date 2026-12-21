import { NextResponse } from "next/server";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { generateOtp, hashOtp } from "@/lib/utils/crypto";
import { sendOtpEmail } from "@/lib/utils/email";
import { checkRateLimit, getClientIp } from "@/lib/utils/rate-limit";

const resendSchema = z.object({
  email: z.string().trim().email().toLowerCase(),
  purpose: z.enum(["signup", "reset"]).default("signup"),
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = resendSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid email" }, { status: 400 });
    }

    const { email, purpose } = parsed.data;
    const ip = getClientIp(request);

    const ipLimit = await checkRateLimit({
      key: `resend:ip:${ip}`,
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
      key: `resend:email:${email}`,
      maxRequests: 5,
      windowSeconds: 900,
    });
    if (!emailLimit.allowed) {
      return NextResponse.json(
        { error: "Too many resend requests. Please try again later." },
        { status: 429 }
      );
    }

    const admin = createAdminClient();
    const { data: existing } = await admin
      .from("otp_codes")
      .select("id, last_sent_at, payload")
      .eq("email", email)
      .eq("purpose", purpose)
      .maybeSingle();

    if (!existing) {
      // Keep response generic for reset, or prompt restart for signup
      if (purpose === "reset") {
        return NextResponse.json({ ok: true });
      }
      return NextResponse.json(
        { error: "Session expired. Please sign up again." },
        { status: 400 }
      );
    }

    const elapsedSeconds =
      (Date.now() - new Date(existing.last_sent_at).getTime()) / 1000;
    if (elapsedSeconds < 30) {
      // Avoid revealing whether a reset OTP is active for this email
      if (purpose === "reset") {
        return NextResponse.json({ ok: true });
      }
      const wait = Math.ceil(30 - elapsedSeconds);
      return NextResponse.json(
        { error: `Please wait ${wait} seconds before requesting a new OTP.` },
        { status: 429 }
      );
    }

    const otp = generateOtp();
    const otpHash = hashOtp(email, purpose, otp);
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();

    await admin
      .from("otp_codes")
      .update({
        otp_hash: otpHash,
        attempts: 0,
        used: false,
        expires_at: expiresAt,
        last_sent_at: new Date().toISOString(),
      })
      .eq("id", existing.id);

    await sendOtpEmail({ to: email, otp, purpose });

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json(
      { error: "Something went wrong. Please try again." },
      { status: 500 }
    );
  }
}
