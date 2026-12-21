"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { signupSchema, type SignupInput } from "@/lib/validations/auth";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { GoogleButton } from "@/components/ui/GoogleButton";

export default function SignupPage() {
  const router = useRouter();
  const [formError, setFormError] = useState("");

  const {
    register,
    watch,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<SignupInput>({
    resolver: zodResolver(signupSchema),
  });

  const passwordValue = watch("password") || "";
  const hasMinLength = passwordValue.length >= 8;
  const hasLetterAndNumber =
    /[A-Za-z]/.test(passwordValue) && /\d/.test(passwordValue);

  const onSubmit = async (values: SignupInput) => {
    setFormError("");
    try {
      const res = await fetch("/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });

      const data = await res.json();
      if (!res.ok) {
        setFormError(data.error || "Unable to create account");
        return;
      }

      router.push(
        `/verify-email?email=${encodeURIComponent(values.email.toLowerCase())}`
      );
    } catch {
      setFormError("Network error. Please try again.");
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
            Create your account
          </h1>
        </div>

        {formError && (
          <div
            role="alert"
            className="mb-4 rounded-xl border border-error/30 bg-error/10 px-4 py-3 text-sm text-error"
          >
            {formError}
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <Input
            label="Full name"
            type="text"
            autoComplete="name"
            placeholder="Ananya Krishnan"
            error={errors.fullName?.message}
            {...register("fullName")}
          />

          <Input
            label="Email"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            error={errors.email?.message}
            {...register("email")}
          />

          <Input
            label="Mobile number"
            type="tel"
            inputMode="numeric"
            maxLength={10}
            prefixText="+91"
            placeholder="9876543210"
            error={errors.mobile?.message}
            {...register("mobile")}
          />

          <div>
            <Input
              label="Password"
              type="password"
              autoComplete="new-password"
              placeholder="Create a password"
              error={errors.password?.message}
              {...register("password")}
            />
            <p className="mt-1.5 text-xs text-muted">
              <span className={hasMinLength ? "text-success" : ""}>
                8+ characters
              </span>{" "}
              ·{" "}
              <span className={hasLetterAndNumber ? "text-success" : ""}>
                letter &amp; number
              </span>
            </p>
          </div>

          <Input
            label="Confirm password"
            type="password"
            autoComplete="new-password"
            placeholder="Re-enter your password"
            error={errors.confirmPassword?.message}
            {...register("confirmPassword")}
          />

          <Button type="submit" fullWidth loading={isSubmitting}>
            Continue
          </Button>
        </form>

        <div className="my-5 flex items-center gap-3">
          <div className="h-px flex-1 bg-border" />
          <span className="text-xs uppercase tracking-wider text-muted">or</span>
          <div className="h-px flex-1 bg-border" />
        </div>

        <GoogleButton />

        <p className="mt-4 text-center text-sm text-muted">
          Already have an account?{" "}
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
