"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { loginSchema, type LoginInput } from "@/lib/validations/auth";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { GoogleButton } from "@/components/ui/GoogleButton";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [formError, setFormError] = useState("");

  const isVerified = searchParams.get("verified") === "1";
  const isReset = searchParams.get("reset") === "1";
  const isOAuthError = searchParams.get("error") === "oauth_failed";

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
  });

  const onSubmit = async (values: LoginInput) => {
    setFormError("");
    try {
      const { createClient } = await import("@/lib/supabase/client");
      const supabase = createClient();
      const { error } = await supabase.auth.signInWithPassword({
        email: values.email,
        password: values.password,
      });

      if (error) {
        setFormError("Email or password is incorrect");
        return;
      }

      router.push("/");
      router.refresh();
    } catch {
      setFormError("Unable to reach the server. Please try again.");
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
            Welcome back
          </h1>
        </div>

        {isVerified && (
          <div
            role="status"
            className="mb-4 rounded-xl border border-success/30 bg-success/10 px-4 py-3 text-sm text-success"
          >
            Email verified. Please log in.
          </div>
        )}

        {isReset && (
          <div
            role="status"
            className="mb-4 rounded-xl border border-success/30 bg-success/10 px-4 py-3 text-sm text-success"
          >
            Password updated. Please log in.
          </div>
        )}

        {(formError || isOAuthError) && (
          <div
            role="alert"
            className="mb-4 rounded-xl border border-error/30 bg-error/10 px-4 py-3 text-sm text-error"
          >
            {formError || "Google sign-in failed. Please try again."}
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <Input
            label="Email"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            error={errors.email?.message}
            {...register("email")}
          />

          <div>
            <Input
              label="Password"
              type="password"
              autoComplete="current-password"
              placeholder="Enter your password"
              error={errors.password?.message}
              {...register("password")}
            />
            <div className="mt-2 text-right">
              <Link
                href="/forgot-password"
                className="text-sm font-medium text-accent hover:underline inline-flex items-center min-h-[44px] px-1"
              >
                Forgot password?
              </Link>
            </div>
          </div>

          <Button type="submit" fullWidth loading={isSubmitting}>
            Log in
          </Button>
        </form>

        <div className="my-5 flex items-center gap-3">
          <div className="h-px flex-1 bg-border" />
          <span className="text-xs uppercase tracking-wider text-muted">or</span>
          <div className="h-px flex-1 bg-border" />
        </div>

        <GoogleButton onError={(msg) => setFormError(msg)} />

        <p className="mt-4 text-center text-sm text-muted">
          New here?{" "}
          <Link
            href="/signup"
            className="inline-flex items-center min-h-[44px] px-1 font-medium text-accent hover:underline"
          >
            Create account
          </Link>
        </p>
      </div>
    </main>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <LoginForm />
    </Suspense>
  );
}
