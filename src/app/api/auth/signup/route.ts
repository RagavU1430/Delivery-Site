import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { signupSchema } from "@/lib/validations/auth";
import { encryptText, generateOtp, hashOtp } from "@/lib/utils/crypto";
import { sendOtpEmail } from "@/lib/utils/email";
import { checkRateLimit, getClientIp } from "@/lib/utils/rate-limit";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = signupSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid input" },
        { status: 400 }
      );
    }

    const { fullName, email, mobile, password } = parsed.data;
    const ip = getClientIp(request);

    const ipLimit = await checkRateLimit({
      key: `signup:ip:${ip}`,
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
      key: `signup:email:${email}`,
      maxRequests: 5,
      windowSeconds: 900,
    });
    if (!emailLimit.allowed) {
      return NextResponse.json(
        { error: "Too many attempts for this email. Please try again later." },
        { status: 429 }
      );
    }

    const admin = createAdminClient();
    const formattedMobile = `+91${mobile}`;

    // Check if mobile number is already registered
    const { data: existingMobile } = await admin
      .from("profiles")
      .select("id")
      .eq("mobile", formattedMobile)
      .maybeSingle();

    if (existingMobile) {
      return NextResponse.json(
        { error: "Unable to create an account with these details. Please log in or try different details." },
        { status: 400 }
      );
    }

    // Check if email already exists; keep response generic to avoid enumeration
    const { data: existingEmail } = await admin
      .from("profiles")
      .select("id")
      .eq("email", email)
      .maybeSingle();

    if (existingEmail) {
      return NextResponse.json({ ok: true });
    }

    const otp = generateOtp();
    const otpHash = hashOtp(email, "signup", otp);
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();

    const { error: upsertError } = await admin.from("otp_codes").upsert(
      {
        email,
        purpose: "signup",
        otp_hash: otpHash,
        attempts: 0,
        max_attempts: 5,
        used: false,
        payload: {
          fullName,
          mobile: formattedMobile,
          encryptedPassword: encryptText(password),
        },
        expires_at: expiresAt,
        last_sent_at: new Date().toISOString(),
      },
      { onConflict: "email,purpose" }
    );

    if (upsertError) {
      return NextResponse.json(
        { error: "Unable to process signup. Please try again." },
        { status: 500 }
      );
    }

    await sendOtpEmail({ to: email, otp, purpose: "signup" });

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json(
      { error: "Something went wrong. Please try again." },
      { status: 500 }
    );
  }
}
