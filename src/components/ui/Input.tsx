"use client";

import { forwardRef, InputHTMLAttributes, useState } from "react";
import { Eye, EyeOff } from "lucide-react";

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
  prefixText?: string;
  hint?: string;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(
  (
    {
      label,
      error,
      prefixText,
      hint,
      type = "text",
      id,
      className = "",
      ...props
    },
    ref
  ) => {
    const [showPassword, setShowPassword] = useState(false);
    const isPassword = type === "password";
    const inputType = isPassword ? (showPassword ? "text" : "password") : type;
    const inputId = id || label.toLowerCase().replace(/\s+/g, "-");

    return (
      <div className="w-full">
        <label
          htmlFor={inputId}
          className="block text-sm font-medium text-foreground mb-1.5"
        >
          {label}
        </label>

        <div
          className={`flex items-center min-h-[44px] rounded-xl bg-white border transition-colors ${
            error
              ? "border-error focus-within:ring-2 focus-within:ring-error/20"
              : "border-border focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/20"
          }`}
        >
          {prefixText && (
            <span className="pl-3.5 pr-2 text-base text-muted select-none border-r border-border py-2">
              {prefixText}
            </span>
          )}

          <input
            ref={ref}
            id={inputId}
            type={inputType}
            aria-invalid={Boolean(error)}
            aria-describedby={error ? `${inputId}-error` : undefined}
            className={`w-full min-h-[44px] bg-transparent px-3.5 py-2.5 text-base text-foreground placeholder:text-muted/70 focus:outline-none ${className}`}
            {...props}
          />

          {isPassword && (
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              className="min-h-[44px] min-w-[44px] flex items-center justify-center text-muted hover:text-foreground transition-colors"
            >
              {showPassword ? (
                <EyeOff className="h-5 w-5" aria-hidden="true" />
              ) : (
                <Eye className="h-5 w-5" aria-hidden="true" />
              )}
            </button>
          )}
        </div>

        {hint && !error && (
          <p className="mt-1.5 text-xs text-muted">{hint}</p>
        )}

        {error && (
          <p id={`${inputId}-error`} role="alert" className="mt-1.5 text-sm text-error">
            {error}
          </p>
        )}
      </div>
    );
  }
);

Input.displayName = "Input";
