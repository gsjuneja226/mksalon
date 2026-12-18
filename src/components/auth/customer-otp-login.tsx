"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { OtpInput } from "./otp-input";

interface CustomerOtpLoginProps {
  onSuccess: (customer: {
    id: string;
    email: string;
    name: string;
    phone: string | null;
    verifiedEmail: boolean;
    blocked: boolean;
  }) => void;
  defaultEmail?: string;
  requireName?: boolean;
}

export function CustomerOtpLogin({
  onSuccess,
  defaultEmail = "",
  requireName = false,
}: CustomerOtpLoginProps) {
  const [step, setStep] = React.useState<"email" | "code">("email");
  const [email, setEmail] = React.useState(defaultEmail);
  const [name, setName] = React.useState("");
  const [phone, setPhone] = React.useState("");
  const [code, setCode] = React.useState("");
  const [website, setWebsite] = React.useState(""); // honeypot
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState("");
  const [info, setInfo] = React.useState("");
  const [cooldown, setCooldown] = React.useState(0);

  React.useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => {
      setCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  async function handleSendCode(e?: React.FormEvent) {
    if (e) e.preventDefault();
    setLoading(true);
    setError("");
    setInfo("");

    try {
      const res = await fetch("/api/auth/customer/send-code", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, purpose: "LOGIN", website }),
      });

      const data = (await res.json()) as {
        ok?: boolean;
        message?: string;
        error?: string;
        retryAfterSeconds?: number;
      };

      if (!res.ok) {
        setError(data.error || "Unable to send code.");
        if (data.retryAfterSeconds) setCooldown(data.retryAfterSeconds);
        setLoading(false);
        return;
      }

      setStep("code");
      setCooldown(60);
      setInfo(data.message || "A 6-digit verification code has been sent to your email.");
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  async function handleVerifyCode(e: React.FormEvent) {
    e.preventDefault();
    if (code.length !== 6) {
      setError("Please enter all 6 digits.");
      return;
    }

    setLoading(true);
    setError("");

    try {
      const res = await fetch("/api/auth/customer/verify-code", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          code,
          name: name.trim() || undefined,
          phone: phone.trim() || undefined,
        }),
      });

      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        customer?: {
          id: string;
          email: string;
          name: string;
          phone: string | null;
          verifiedEmail: boolean;
          blocked: boolean;
        };
      };

      if (!res.ok || !data.customer) {
        setError(data.error || "Invalid or expired code.");
        setLoading(false);
        return;
      }

      onSuccess(data.customer);
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  if (step === "email") {
    return (
      <form onSubmit={handleSendCode} className="space-y-4">
        <div className="hidden" aria-hidden="true">
          <Label htmlFor="login-website">Website</Label>
          <Input
            id="login-website"
            tabIndex={-1}
            autoComplete="off"
            value={website}
            onChange={(e) => setWebsite(e.target.value)}
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="customer-email">Email address</Label>
          <Input
            id="customer-email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="claire@example.com"
          />
          <p className="text-xs text-text-muted">
            We will email you a 6-digit one-time code. No password required.
          </p>
        </div>

        {requireName && (
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="customer-name">Full name</Label>
              <Input
                id="customer-name"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Claire Bennett"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="customer-phone">Phone number</Label>
              <Input
                id="customer-phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="(614) 555-0148"
              />
            </div>
          </div>
        )}

        {error && (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        )}

        <Button type="submit" variant="primary" size="lg" disabled={loading}>
          {loading ? "Sending code..." : "Send 6-digit code"}
        </Button>
      </form>
    );
  }

  return (
    <form onSubmit={handleVerifyCode} className="space-y-5">
      <div className="space-y-1">
        <p className="text-sm font-medium text-brand">
          Enter code sent to {email}
        </p>
        {info && <p className="text-xs text-text-muted">{info}</p>}
      </div>

      <OtpInput value={code} onChange={setCode} disabled={loading} />

      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" variant="primary" size="lg" disabled={loading || code.length < 6}>
          {loading ? "Verifying..." : "Verify & continue"}
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={cooldown > 0 || loading}
          onClick={() => handleSendCode()}
        >
          {cooldown > 0 ? `Resend in ${cooldown}s` : "Resend code"}
        </Button>
        <Button
          type="button"
          variant="link"
          size="sm"
          onClick={() => {
            setStep("email");
            setCode("");
            setError("");
          }}
        >
          Use a different email
        </Button>
      </div>
    </form>
  );
}
