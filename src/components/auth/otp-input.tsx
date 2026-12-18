"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

interface OtpInputProps {
  value: string;
  onChange: (val: string) => void;
  disabled?: boolean;
  id?: string;
  label?: string;
}

export function OtpInput({
  value,
  onChange,
  disabled = false,
  id = "otp-input",
  label = "6-digit verification code",
}: OtpInputProps) {
  const inputsRef = React.useRef<Array<HTMLInputElement | null>>([]);
  const digits = Array.from({ length: 6 }, (_, i) => value[i] || "");

  function focusIndex(idx: number) {
    const clamped = Math.max(0, Math.min(5, idx));
    inputsRef.current[clamped]?.focus();
  }

  function handleChange(idx: number, raw: string) {
    const cleaned = raw.replace(/\D/g, "");
    if (!cleaned) {
      const next = [...digits];
      next[idx] = "";
      onChange(next.join(""));
      return;
    }

    // Handle paste or autofill into a single box
    if (cleaned.length > 1) {
      const sliced = cleaned.slice(0, 6);
      onChange(sliced);
      focusIndex(Math.min(5, sliced.length));
      return;
    }

    const next = [...digits];
    next[idx] = cleaned;
    onChange(next.join(""));
    if (idx < 5) {
      focusIndex(idx + 1);
    }
  }

  function handleKeyDown(idx: number, e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Backspace" && !digits[idx] && idx > 0) {
      e.preventDefault();
      const next = [...digits];
      next[idx - 1] = "";
      onChange(next.join(""));
      focusIndex(idx - 1);
    } else if (e.key === "ArrowLeft" && idx > 0) {
      e.preventDefault();
      focusIndex(idx - 1);
    } else if (e.key === "ArrowRight" && idx < 5) {
      e.preventDefault();
      focusIndex(idx + 1);
    }
  }

  function handlePaste(e: React.ClipboardEvent<HTMLInputElement>) {
    e.preventDefault();
    const pasted = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
    if (pasted) {
      onChange(pasted);
      focusIndex(Math.min(5, pasted.length));
    }
  }

  return (
    <div role="group" aria-label={label} className="flex items-center gap-2 sm:gap-3">
      {digits.map((digit, idx) => (
        <input
          key={idx}
          ref={(el) => {
            inputsRef.current[idx] = el;
          }}
          id={idx === 0 ? id : `${id}-${idx}`}
          type="text"
          inputMode="numeric"
          pattern="[0-9]*"
          maxLength={6}
          autoComplete={idx === 0 ? "one-time-code" : "off"}
          aria-label={`Digit ${idx + 1} of 6`}
          disabled={disabled}
          value={digit}
          onChange={(e) => handleChange(idx, e.target.value)}
          onKeyDown={(e) => handleKeyDown(idx, e)}
          onPaste={handlePaste}
          className={cn(
            "h-12 w-11 rounded-2xl border border-input bg-background text-center text-lg font-semibold text-brand transition-colors sm:h-14 sm:w-12",
            "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:border-brand",
            "disabled:opacity-50"
          )}
        />
      ))}
    </div>
  );
}
