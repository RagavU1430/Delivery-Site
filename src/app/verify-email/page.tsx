"use client";

import { FormEvent, Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { maskEmail } from "@/lib/utils/format";
import { Button } from "@/components/ui/Button";
import { OtpInput } from "@/components/ui/OtpInput";

function VerifyEmailForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const email = searchParams.get("email") || "";

  const [otp, setOtp] = useState("");
  const [error, setError] = useState("");
  const [statusMessage, setStatusMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [countdown, setCountdown] = useState(30);

  useEffect(() => {
    if (countdown <= 0) return;
    const timer = setTimeout(() => setCountdown((c) => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [countdown]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setStatusMessage("");

    if (!/^\d{6}$/.test(otp)) {
      setError("Enter the 6-digit OTP");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/auth/verify-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, otp, purpose: "signup" }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Invalid OTP");
        setLoading(false);
        return;
      }

      router.push("/login?verified=1");
    } catch {
      setError("Network error. Please try again.");
      setLoading(false);
    }
  };

  const handleResend = async () => {
    if (countdown > 0 || resending) return;
    setError("");
    setStatusMessage("");
    setResending(true);

    try {
      const res = await fetch("/api/auth/resend-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, purpose: "signup" }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Unable to resend OTP");
      } else {
        setOtp("");
        setCountdown(30);
        setStatusMessage("A new 6-digit OTP has been sent.");
      }
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setResending(false);
    }
  };

  if (!email) {
    return (
      <main className="min-h-screen bg-artisanal flex items-center justify-center px-4 py-8 sm:py-10">
        <div className="w-full max-w-[420px] bg-white/95 backdrop-blur-[2px] border border-border rounded-xl p-5 sm:p-8 text-center">
          <h1 className="font-serif text-2xl font-semibold text-foreground">
            Verification required
          </h1>
          <p className="mt-2 text-base text-muted">
            Please start by creating an account.
          </p>
          <div className="mt-6">
            <Link href="/signup">
              <Button fullWidth>Go to Sign up</Button>
            </Link>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-artisanal flex items-center justify-center px-4 py-8 sm:py-10">
      <div className="w-full max-w-[420px] bg-white/95 backdrop-blur-[2px] border border-border rounded-xl p-5 sm:p-8">
        <div className="mb-6">
          <Link
            href="/products"
            className="font-serif text-xl font-semibold text-foreground"
          >
            Sirunalli
          </Link>
          <h1 className="mt-4 font-serif text-2xl font-semibold text-foreground">
            Verify your email
          </h1>
          <p className="mt-2 text-base text-muted">
            Enter the 6-digit code sent to{" "}
            <span className="font-medium text-foreground">
              {maskEmail(email)}
            </span>
          </p>
        </div>

        {statusMessage && (
          <div
            role="status"
            className="mb-4 rounded-xl border border-success/30 bg-success/10 px-4 py-3 text-sm text-success"
          >
            {statusMessage}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-6">
          <OtpInput
            value={otp}
            onChange={(val) => {
              setOtp(val);
              if (error) setError("");
            }}
            disabled={loading}
            error={error}
          />

          <Button type="submit" fullWidth loading={loading}>
            Verify &amp; create account
          </Button>
        </form>

        <div className="mt-5 flex items-center justify-between gap-2 flex-wrap text-sm">
          <span className="text-muted">Didn&apos;t receive the code?</span>
          <button
            type="button"
            disabled={countdown > 0 || resending}
            onClick={handleResend}
            className="min-h-[44px] px-2 font-medium text-accent hover:underline disabled:text-muted disabled:no-underline disabled:cursor-not-allowed"
          >
            {countdown > 0 ? `Resend OTP (${countdown}s)` : "Resend OTP"}
          </button>
        </div>
      </div>
    </main>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense fallback={null}>
      <VerifyEmailForm />
    </Suspense>
  );
}
