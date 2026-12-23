"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, Lock, ShieldCheck } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function OwnerLoginForm() {
  const router = useRouter();
  const [step, setStep] = React.useState<"password" | "otp">("password");
  const [password, setPassword] = React.useState("");
  const [showPassword, setShowPassword] = React.useState(false);
  const [otpCode, setOtpCode] = React.useState("");
  const [maskedEmail, setMaskedEmail] = React.useState("mk***@gmail.com");
  const [cooldown, setCooldown] = React.useState(0);
  const [loading, setLoading] = React.useState(false);
  const [resending, setResending] = React.useState(false);
  const [error, setError] = React.useState("");
  const [info, setInfo] = React.useState("");

  React.useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => {
      setCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  async function handlePasswordSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    setInfo("");
    try {
      const res = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        requiresOtp?: boolean;
        maskedEmail?: string;
        cooldownSeconds?: number;
        error?: string;
      };
      if (!res.ok) {
        setError(data.error || "Incorrect password.");
        setLoading(false);
        return;
      }
      if (data.requiresOtp) {
        setMaskedEmail(data.maskedEmail || "mk***@gmail.com");
        setCooldown(data.cooldownSeconds && data.cooldownSeconds > 0 ? data.cooldownSeconds : 60);
        setInfo(
          data.cooldownSeconds && data.cooldownSeconds > 0
            ? "Use the verification code sent to your owner email."
            : `We sent a 6-digit code to ${data.maskedEmail || "mk***@gmail.com"}.`
        );
        setStep("otp");
        setLoading(false);
        return;
      }
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
      setLoading(false);
    }
  }

  async function handleOtpSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    setInfo("");
    try {
      const res = await fetch("/api/admin/verify-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "verify", code: otpCode.trim() }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        expired?: boolean;
        error?: string;
      };
      if (!res.ok) {
        setError(data.error || "Invalid verification code.");
        if (data.expired) {
          setStep("password");
          setOtpCode("");
        }
        setLoading(false);
        return;
      }
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
      setLoading(false);
    }
  }

  async function handleResend() {
    if (cooldown > 0 || resending) return;
    setResending(true);
    setError("");
    setInfo("");
    try {
      const res = await fetch("/api/admin/verify-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "resend" }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        expired?: boolean;
        error?: string;
      };
      if (!res.ok) {
        setError(data.error || "Could not resend code.");
        if (data.expired) {
          setStep("password");
          setOtpCode("");
        }
      } else {
        setCooldown(60);
        setInfo(`A new 6-digit code was sent to ${maskedEmail}.`);
      }
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setResending(false);
    }
  }

  return (
    <div className="mx-auto flex min-h-[75vh] max-w-md items-center justify-center px-4 py-12">
      <Card tone="white" className="w-full p-6 sm:p-8 space-y-5">
        <div className="space-y-1.5 text-center">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-surface-soft text-brand">
            {step === "password" ? (
              <Lock className="h-5 w-5" aria-hidden="true" />
            ) : (
              <ShieldCheck className="h-5 w-5" aria-hidden="true" />
            )}
          </div>
          <h1 className="font-display text-3xl font-medium text-brand">
            {step === "password" ? "Owner Panel" : "Verify Sign-In"}
          </h1>
          <p className="text-xs text-text-muted">
            {step === "password"
              ? "Enter the owner password to access MK Salon & Spa management."
              : `Enter the 6-digit verification code sent to ${maskedEmail}. Valid for a 24-hour session.`}
          </p>
        </div>

        {step === "password" ? (
          <form onSubmit={handlePasswordSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="owner-password">Owner password</Label>
              <div className="relative">
                <Input
                  id="owner-password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter password"
                  autoFocus
                  required
                  className="pr-10"
                />
                <button
                  type="button"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-text-muted hover:text-text cursor-pointer"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>

            {error && (
              <p role="alert" className="text-xs font-medium text-danger">
                {error}
              </p>
            )}

            <Button
              type="submit"
              variant="primary"
              size="lg"
              className="w-full"
              disabled={loading || !password}
            >
              {loading ? "Verifying..." : "Continue"}
            </Button>
          </form>
        ) : (
          <form onSubmit={handleOtpSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="owner-otp">6-digit verification code</Label>
              <Input
                id="owner-otp"
                name="otp"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                placeholder="000000"
                autoFocus
                required
                className="text-center text-xl tracking-[0.35em] font-semibold"
              />
            </div>

            {info && (
              <p className="text-xs text-brand font-medium">{info}</p>
            )}

            {error && (
              <p role="alert" className="text-xs font-medium text-danger">
                {error}
              </p>
            )}

            <Button
              type="submit"
              variant="primary"
              size="lg"
              className="w-full"
              disabled={loading || otpCode.length !== 6}
            >
              {loading ? "Confirming..." : "Verify & unlock panel"}
            </Button>

            <div className="flex items-center justify-between text-xs">
              <button
                type="button"
                onClick={() => {
                  setStep("password");
                  setOtpCode("");
                  setError("");
                  setInfo("");
                }}
                className="text-text-muted hover:text-text cursor-pointer"
              >
                ← Back to password
              </button>
              <button
                type="button"
                onClick={handleResend}
                disabled={cooldown > 0 || resending}
                className="font-medium text-brand hover:underline disabled:opacity-50 cursor-pointer"
              >
                {resending
                  ? "Sending..."
                  : cooldown > 0
                    ? `Resend in ${cooldown}s`
                    : "Resend code"}
              </button>
            </div>
          </form>
        )}

        <div className="text-center pt-1">
          <Link href="/" className="text-xs text-text-muted hover:text-text">
            ← Back to public site
          </Link>
        </div>
      </Card>
    </div>
  );
}
