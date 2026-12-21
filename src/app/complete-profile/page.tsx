"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  completeProfileSchema,
  type CompleteProfileInput,
} from "@/lib/validations/auth";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";

export default function CompleteProfilePage() {
  const router = useRouter();
  const [formError, setFormError] = useState("");

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<CompleteProfileInput>({
    resolver: zodResolver(completeProfileSchema),
  });

  const onSubmit = async (values: CompleteProfileInput) => {
    setFormError("");
    const { createClient } = await import("@/lib/supabase/client");
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      router.push("/login");
      return;
    }

    const { error } = await supabase
      .from("profiles")
      .update({ mobile: `+91${values.mobile}` })
      .eq("id", user.id);

    if (error) {
      if (error.code === "23505") {
        setFormError("This mobile number is already registered");
      } else {
        setFormError("Unable to save mobile number. Please try again.");
      }
      return;
    }

    router.push("/");
    router.refresh();
  };

  return (
    <main className="min-h-screen bg-artisanal flex items-center justify-center px-4 py-8 sm:py-10">
      <div className="w-full max-w-[420px] bg-white/95 backdrop-blur-[2px] border border-border rounded-xl p-5 sm:p-8">
        <div className="mb-6">
          <span className="font-serif text-xl font-semibold text-foreground">
            Sirunalli
          </span>
          <h1 className="mt-4 font-serif text-2xl font-semibold text-foreground">
            Add your mobile number
          </h1>
          <p className="mt-2 text-base text-muted">
            We&apos;ll use this for order updates.
          </p>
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
            label="Mobile number"
            type="tel"
            inputMode="numeric"
            maxLength={10}
            prefixText="+91"
            placeholder="9876543210"
            error={errors.mobile?.message}
            {...register("mobile")}
          />

          <Button type="submit" fullWidth loading={isSubmitting}>
            Continue
          </Button>
        </form>
      </div>
    </main>
  );
}
