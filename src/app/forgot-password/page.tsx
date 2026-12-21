"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  forgotPasswordEmailSchema,
  resetPasswordSchema,
} from "@/lib/validations/auth";
import { maskEmail } from "@/lib/utils/format";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { OtpInput } from "@/components/ui/OtpInput";

type Step = 1 | 2 | 3;

export default function ForgotPasswordPage() {
  const router = useRouter();
  const [step, setStep] = useState<Step>(1);
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [countdown, setCountdown] = useState(0);

  useEffect(() => {
    if (countdown <= 0) return;
    const timer = setTimeout(() => setCountdown((c) => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [countdown]);

  const emailForm = useForm<{ email: string }>({
    resolver: zodResolver(forgotPasswordEmailSchema),
  });

  const passwordForm = useForm<{ password: string; confirmPassword: string }>({
    resolver: zodResolver(resetPasswordSchema),
  });

  const handleSendOtp = async (values: { email: string }) => {
    setError("");
    setNotice("");
    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: values.email }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Unable to send OTP");
        return;
      }

      setEmail(values.email.toLowerCase());
      setNotice(data.message || "If this email is registered, an OTP has been sent");
      setCountdown(30);
      setStep(2);
    } catch {
      setError("Network error. Please try again.");
    }
  };

  const handleVerifyOtp = async (e: FormEvent) => {
    e.preventDefault();
    setError("");

    if (!/^\d{6}$/.test(otp)) {
      setError("Enter the 6-digit OTP");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/auth/verify-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, otp, purpose: "reset" }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Invalid OTP");
        setLoading(false);
        return;
      }

      setLoading(false);
      setStep(3);
    } catch {
      setError("Network error. Please try again.");
      setLoading(false);
    }
  };

  const handleResend = async () => {
    if (countdown > 0) return;
    setError("");
    try {
      const res = await fetch("/api/auth/resend-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, purpose: "reset" }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Unable to resend OTP");
      } else {
        setOtp("");
        setCountdown(30);
        setNotice("If this email is registered, an OTP has been sent");
      }
    } catch {
      setError("Network error. Please try again.");
    }
  };

  const handleResetPassword = async (values: {
    password: string;
    confirmPassword: string;
  }) => {
    setError("");
    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          otp,
          password: values.password,
          confirmPassword: values.confirmPassword,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Unable to update password");
        return;
      }

      router.push("/login?reset=1");
    } catch {
      setError("Network error. Please try again.");
    }
  };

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
            {step === 1 && "Reset your password"}
            {step === 2 && "Enter verification code"}
            {step === 3 && "Set a new password"}
          </h1>
          {step === 2 && (
            <p className="mt-2 text-base text-muted">
              Sent to{" "}
              <span className="font-medium text-foreground">
                {maskEmail(email)}
              </span>
            </p>
          )}
        </div>

        {notice && step === 2 && (
          <div
            role="status"
            className="mb-4 rounded-xl border border-border bg-background px-4 py-3 text-sm text-foreground"
          >
            {notice}
          </div>
        )}

        {error && step !== 2 && (
          <div
            role="alert"
            className="mb-4 rounded-xl border border-error/30 bg-error/10 px-4 py-3 text-sm text-error"
          >
            {error}
          </div>
        )}

        {step === 1 && (
          <form
            onSubmit={emailForm.handleSubmit(handleSendOtp)}
            className="space-y-4"
            noValidate
          >
            <Input
              label="Email"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              error={emailForm.formState.errors.email?.message}
              {...emailForm.register("email")}
            />

            <Button
              type="submit"
              fullWidth
              loading={emailForm.formState.isSubmitting}
            >
              Send OTP
            </Button>
          </form>
        )}

        {step === 2 && (
          <>
            <form onSubmit={handleVerifyOtp} className="space-y-6">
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
                Verify code
              </Button>
            </form>

            <div className="mt-5 flex items-center justify-between gap-2 flex-wrap text-sm">
              <button
                type="button"
                onClick={() => {
                  setStep(1);
                  setOtp("");
                  setError("");
                }}
                className="min-h-[44px] px-1 text-muted hover:text-foreground"
              >
                Change email
              </button>

              <button
                type="button"
                disabled={countdown > 0}
                onClick={handleResend}
                className="min-h-[44px] px-1 font-medium text-accent hover:underline disabled:text-muted disabled:no-underline disabled:cursor-not-allowed"
              >
                {countdown > 0 ? `Resend OTP (${countdown}s)` : "Resend OTP"}
              </button>
            </div>
          </>
        )}

        {step === 3 && (
          <form
            onSubmit={passwordForm.handleSubmit(handleResetPassword)}
            className="space-y-4"
            noValidate
          >
            <Input
              label="New password"
              type="password"
              autoComplete="new-password"
              placeholder="At least 8 characters"
              hint="At least 8 characters, with a letter and a number"
              error={passwordForm.formState.errors.password?.message}
              {...passwordForm.register("password")}
            />

            <Input
              label="Confirm password"
              type="password"
              autoComplete="new-password"
              placeholder="Re-enter your new password"
              error={passwordForm.formState.errors.confirmPassword?.message}
              {...passwordForm.register("confirmPassword")}
            />

            <Button
              type="submit"
              fullWidth
              loading={passwordForm.formState.isSubmitting}
            >
              Update password
            </Button>
          </form>
        )}

        <p className="mt-4 text-center text-sm text-muted">
          Remembered your password?{" "}
          <Link
            href="/login"
            className="inline-flex items-center min-h-[44px] px-1 font-medium text-accent hover:underline"
          >
            Log in
          </Link>
        </p>
      </div>
    </main>
  );
}
