"use client";

import * as React from "react";
import Link from "next/link";
import { Check, Calendar, Clock, Sparkles, AlertCircle } from "lucide-react";
import { CustomerOtpLogin } from "@/components/auth/customer-otp-login";
import { ClerkCustomerSignIn } from "@/components/auth/clerk-customer-auth";
import { OtpInput } from "@/components/auth/otp-input";
import { StoreStatusChip } from "@/components/brand/store-status-chip";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { SALON_CONFIG } from "@/lib/config/salon";
import type { DemoService, PublicStoreStatus } from "@/lib/data/demo-seed";
import type { AvailableSlot, DayAvailabilityResult } from "@/lib/availability/engine";
import { cn, formatCurrency, formatDuration } from "@/lib/utils";

interface CustomerInfo {
  id: string;
  email: string;
  name: string;
  phone: string | null;
  verifiedEmail: boolean;
  blocked: boolean;
}

interface BookingConfirmation {
  id: string;
  reference: string;
  status: string;
  startTime: string;
  endTime: string;
  totalDurationMinutes: number;
  totalPriceCents: number;
  items: { serviceNameSnapshot: string }[];
  manageToken?: string;
}

const DRAFT_STORAGE_KEY = "mk_booking_draft_v2";

const MAX_ADVANCE_DAYS = 2;

function getSalonTodayDateStr(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: SALON_CONFIG.timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

function addDaysToDateStr(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

export function BookingWizard({
  services,
  storeStatus,
  initialCustomer,
  preselectedServiceSlug,
  prefillEmail,
  prefillNotes,
  clerkEnabled = false,
}: {
  services: DemoService[];
  storeStatus: PublicStoreStatus;
  initialCustomer: CustomerInfo | null;
  preselectedServiceSlug?: string;
  prefillEmail?: string;
  prefillNotes?: string;
  clerkEnabled?: boolean;
}) {
  const [step, setStep] = React.useState<1 | 2 | 3 | 4 | 5>(1);
  const [activeCategory, setActiveCategory] = React.useState<string>(() => {
    if (preselectedServiceSlug) {
      const match = services.find((s) => s.slug === preselectedServiceSlug);
      if (match) return match.categorySlug;
    }
    return "threading";
  });
  const [selectedServiceIds, setSelectedServiceIds] = React.useState<string[]>(() => {
    if (preselectedServiceSlug) {
      const match = services.find((s) => s.slug === preselectedServiceSlug);
      if (match) return [match.id];
    }
    return [];
  });
  const todayDateStr = getSalonTodayDateStr();
  const maxBookingDateStr = addDaysToDateStr(todayDateStr, MAX_ADVANCE_DAYS);
  const [selectedDate, setSelectedDate] = React.useState<string>(todayDateStr);
  const [availability, setAvailability] = React.useState<DayAvailabilityResult | null>(null);
  const [loadingSlots, setLoadingSlots] = React.useState(false);
  const [selectedSlot, setSelectedSlot] = React.useState<AvailableSlot | null>(null);
  const [customer, setCustomer] = React.useState<CustomerInfo | null>(initialCustomer);
  const [phoneInput, setPhoneInput] = React.useState(initialCustomer?.phone || "");
  const [savingPhone, setSavingPhone] = React.useState(false);
  const [notes, setNotes] = React.useState(prefillNotes || "");

  // Step 4: Per-booking OTP
  const [bookingCodeSent, setBookingCodeSent] = React.useState(false);
  const [bookingCode, setBookingCode] = React.useState("");
  const [sendingCode, setSendingCode] = React.useState(false);
  const [confirming, setConfirming] = React.useState(false);
  const [cooldown, setCooldown] = React.useState(0);
  const [error, setError] = React.useState("");
  const [idempotencyKey, setIdempotencyKey] = React.useState(() =>
    typeof crypto !== "undefined" && crypto.randomUUID
      ? crypto.randomUUID()
      : `bk-${Date.now()}`
  );
  const [confirmation, setConfirmation] = React.useState<BookingConfirmation | null>(null);
  const [waitlistJoined, setWaitlistJoined] = React.useState(false);

  React.useEffect(() => {
    try {
      const raw = sessionStorage.getItem(DRAFT_STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as {
        expiresAt: number;
        selectedServiceIds: string[];
        selectedDate: string;
        selectedSlot: AvailableSlot | null;
        notes: string;
        step: 1 | 2 | 3 | 4;
      };
      if (parsed.expiresAt > Date.now() && !preselectedServiceSlug) {
        const minDate = getSalonTodayDateStr();
        const maxDate = addDaysToDateStr(minDate, MAX_ADVANCE_DAYS);
        const restoredDate =
          parsed.selectedDate && parsed.selectedDate >= minDate && parsed.selectedDate <= maxDate
            ? parsed.selectedDate
            : minDate;
        setSelectedServiceIds(parsed.selectedServiceIds || []);
        setSelectedDate(restoredDate);
        setSelectedSlot(restoredDate === parsed.selectedDate ? parsed.selectedSlot || null : null);
        setNotes(parsed.notes || "");
        if (parsed.step && parsed.step < 5) setStep(parsed.step);
      }
    } catch {
      // ignore
    }
  }, [preselectedServiceSlug]);

  React.useEffect(() => {
    if (step === 5) {
      sessionStorage.removeItem(DRAFT_STORAGE_KEY);
      return;
    }
    try {
      sessionStorage.setItem(
        DRAFT_STORAGE_KEY,
        JSON.stringify({
          expiresAt: Date.now() + 30 * 60 * 1000,
          selectedServiceIds,
          selectedDate,
          selectedSlot,
          notes,
          step,
        })
      );
    } catch {
      // ignore
    }
  }, [selectedServiceIds, selectedDate, selectedSlot, notes, step]);

  React.useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
    setError("");
  }, [step]);

  React.useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => {
      setCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  // Fetch availability when on Step 2 (Date & time)
  React.useEffect(() => {
    if (step !== 2 || selectedServiceIds.length === 0) return;
    let active = true;
    setLoadingSlots(true);
    setError("");

    const params = new URLSearchParams({
      date: selectedDate,
      serviceIds: selectedServiceIds.join(","),
    });

    fetch(`/api/availability?${params.toString()}`)
      .then((res) => res.json())
      .then((data: DayAvailabilityResult) => {
        if (!active) return;
        setAvailability(data);
        setSelectedSlot(null);
      })
      .catch(() => {
        if (!active) return;
        setError("Unable to load time slots. Please try again.");
      })
      .finally(() => {
        if (active) setLoadingSlots(false);
      });

    return () => {
      active = false;
    };
  }, [step, selectedDate, selectedServiceIds]);

  const selectedServices = services.filter((s) => selectedServiceIds.includes(s.id));
  const filteredServices =
    activeCategory === "all"
      ? services
      : services.filter((s) => s.categorySlug === activeCategory);
  const totalDuration = selectedServices.reduce((sum, s) => sum + s.durationMinutes, 0);
  const totalPrice = selectedServices.reduce((sum, s) => sum + s.priceCents, 0);

  if (customer?.blocked) {
    return (
      <Card tone="blush" className="mx-auto max-w-xl p-8 text-center space-y-4">
        <AlertCircle className="mx-auto h-8 w-8 text-brand" />
        <h1 className="font-display text-3xl font-medium text-brand">
          Please call the salon to book
        </h1>
        <p className="text-sm text-text-muted">
          Online booking is currently unavailable for your profile. Please call us at{" "}
          <a href={SALON_CONFIG.phone.href} className="font-medium text-brand underline">
            {SALON_CONFIG.phone.display}
          </a>
          .
        </p>
      </Card>
    );
  }

  if (!storeStatus.bookingEnabledFuture) {
    return (
      <Card tone="blush" className="mx-auto max-w-xl p-8 text-center space-y-4">
        <StoreStatusChip status={storeStatus} />
        <h1 className="font-display text-4xl font-medium text-brand">
          {storeStatus.headline}
        </h1>
        <p className="text-sm text-text-muted">
          {storeStatus.detail ||
            `Online booking is temporarily paused. Please call us at ${SALON_CONFIG.phone.display}.`}
        </p>
        <a
          href={SALON_CONFIG.phone.href}
          className={cn(buttonVariants({ variant: "primary", size: "lg" }))}
        >
          Call {SALON_CONFIG.phone.display}
        </a>
      </Card>
    );
  }

  function toggleService(id: string) {
    setSelectedServiceIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  async function handleSendBookingOtp() {
    if (!customer || !selectedSlot) return;
    setSendingCode(true);
    setError("");

    try {
      const res = await fetch("/api/auth/customer/send-code", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: customer.email,
          purpose: "BOOKING",
          bookingDraft: {
            serviceIds: selectedServiceIds,
            staffId: null,
            startTimeIso: selectedSlot.startTimeIso,
          },
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        retryAfterSeconds?: number;
      };
      if (!res.ok) {
        setError(data.error || "Unable to send verification code.");
        if (data.retryAfterSeconds) setCooldown(data.retryAfterSeconds);
        return;
      }
      setBookingCodeSent(true);
      setCooldown(60);
    } catch {
      setError("Network error sending verification code.");
    } finally {
      setSendingCode(false);
    }
  }

  async function handleConfirmBooking(e?: React.FormEvent) {
    if (e) e.preventDefault();
    if (!selectedSlot || (!clerkEnabled && bookingCode.length !== 6)) return;
    setConfirming(true);
    setError("");

    try {
      const res = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          serviceIds: selectedServiceIds,
          staffId: null,
          startTimeIso: selectedSlot.startTimeIso,
          notes,
          otpCode: clerkEnabled ? "CLERK_VERIFIED" : bookingCode,
          idempotencyKey,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        booking?: BookingConfirmation;
        manageToken?: string;
      };

      if (!res.ok || !data.booking) {
        setError(data.error || "Unable to confirm appointment.");
        setIdempotencyKey(
          typeof crypto !== "undefined" && crypto.randomUUID
            ? crypto.randomUUID()
            : `bk-${Date.now()}`
        );
        return;
      }

      setConfirmation({ ...data.booking, manageToken: data.manageToken });
      setStep(5);
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setConfirming(false);
    }
  }

  async function handleJoinWaitlist() {
    if (!customer) {
      setStep(3);
      return;
    }
    const res = await fetch("/api/waitlist", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        serviceId: selectedServiceIds[0],
        staffId: null,
        desiredDate: selectedDate,
      }),
    });
    if (res.ok) {
      setWaitlistJoined(true);
    }
  }

  const STEP_LABELS = [
    { full: "Services", short: "Services" },
    { full: "Date & time", short: "Time" },
    { full: "Your details", short: "Details" },
    { full: "Verify & confirm", short: "Confirm" },
  ];

  return (
    <div className="space-y-4 pb-20 sm:space-y-6 md:pb-0">
      {step < 5 && (
        <div className="space-y-3 sm:space-y-4">
          <div className="flex flex-col items-start gap-1.5 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
            <StoreStatusChip status={storeStatus} />
            <p className="text-xs text-text-muted">{SALON_CONFIG.policies.paymentNote}</p>
          </div>

          <nav aria-label="Booking progress" className="grid grid-cols-4 gap-1.5 sm:gap-2">
            {STEP_LABELS.map((label, idx) => {
              const stepNum = (idx + 1) as 1 | 2 | 3 | 4;
              const isDone = step > stepNum;
              const isCurrent = step === stepNum;
              return (
                <div
                  key={label.full}
                  className={cn(
                    "rounded-xl border px-1.5 py-1.5 text-center text-[11px] transition-colors sm:rounded-2xl sm:px-3 sm:py-2 sm:text-left sm:text-xs",
                    isCurrent
                      ? "border-brand bg-blush/60 font-medium text-brand"
                      : isDone
                        ? "border-brand/30 bg-surface-soft text-brand"
                        : "border-border bg-background text-text-muted"
                  )}
                >
                  <span className="hidden sm:inline">
                    {stepNum}. {label.full}
                  </span>
                  <span className="sm:hidden">
                    {stepNum}. {label.short}
                  </span>
                </div>
              );
            })}
          </nav>
        </div>
      )}

      {/* STEP 1: Select Services */}
      {step === 1 && (
        <div className="grid gap-5 lg:grid-cols-12 lg:gap-8">
          <div className="min-w-0 space-y-3.5 sm:space-y-4 lg:col-span-8">
            <h1 className="font-display text-2xl font-medium text-brand sm:text-4xl">
              Select your services
            </h1>

            {/* Wrapped category filter pills (no horizontal scrollbar) */}
            <div className="flex flex-wrap gap-1.5 sm:gap-2">
              {[
                { slug: "threading", label: "Threading" },
                { slug: "facials", label: "Facials" },
                { slug: "lashes", label: "Lashes" },
                { slug: "waxing", label: "Waxing" },
                { slug: "addons", label: "Add-Ons" },
                { slug: "permanent-makeup", label: "Permanent Makeup" },
                { slug: "makeup-henna", label: "Makeup & Henna" },
                { slug: "massages", label: "Massages" },
                { slug: "hair", label: "Haircuts" },
                { slug: "all", label: "All" },
              ].map((cat) => (
                <button
                  key={cat.slug}
                  type="button"
                  onClick={() => setActiveCategory(cat.slug)}
                  className={cn(
                    "rounded-full border px-3 py-1 text-xs font-medium transition-colors cursor-pointer sm:px-4 sm:py-1.5",
                    activeCategory === cat.slug
                      ? "border-brand bg-brand text-white"
                      : "border-border bg-surface-soft text-text-muted hover:text-brand"
                  )}
                >
                  {cat.label}
                </button>
              ))}
            </div>

            <div className="grid gap-2 sm:grid-cols-2 sm:gap-3">
              {filteredServices.map((srv) => {
                const selected = selectedServiceIds.includes(srv.id);
                return (
                  <button
                    key={srv.id}
                    type="button"
                    onClick={() => toggleService(srv.id)}
                    className={cn(
                      "flex w-full items-center justify-between gap-3 rounded-xl border px-3 py-2.5 text-left transition-all cursor-pointer sm:flex-col sm:items-stretch sm:justify-between sm:rounded-2xl sm:p-4",
                      selected
                        ? "border-brand bg-blush/60 shadow-[var(--shadow-subtle)]"
                        : "border-border bg-background hover:border-brand/50"
                    )}
                  >
                    <div className="min-w-0 flex-1 sm:flex sm:items-start sm:justify-between sm:gap-3">
                      <div className="min-w-0">
                        <p className="hidden text-[11px] text-text-muted sm:block">
                          {srv.categoryName}
                        </p>
                        <p className="truncate font-display text-base font-medium text-brand sm:whitespace-normal sm:text-xl">
                          {srv.name}
                        </p>
                        <p className="text-[11px] text-text-muted sm:hidden">
                          {formatDuration(srv.durationMinutes)}
                        </p>
                      </div>
                      <span
                        className={cn(
                          "hidden sm:flex h-6 w-6 shrink-0 items-center justify-center rounded-full border",
                          selected
                            ? "border-brand bg-brand text-white"
                            : "border-border bg-background"
                        )}
                      >
                        {selected && <Check className="h-3.5 w-3.5" />}
                      </span>
                    </div>

                    <p className="mt-1.5 hidden text-xs text-text-muted sm:block">
                      {srv.shortDescription}
                    </p>

                    <div className="flex shrink-0 items-center gap-2 sm:mt-3 sm:justify-between">
                      <span className="hidden text-sm font-medium text-brand sm:inline">
                        {formatDuration(srv.durationMinutes)}
                      </span>
                      <span className="text-sm font-semibold text-brand sm:font-medium">
                        {formatCurrency(srv.priceCents)}
                      </span>
                      <span
                        className={cn(
                          "flex sm:hidden h-5 w-5 shrink-0 items-center justify-center rounded-full border",
                          selected
                            ? "border-brand bg-brand text-white"
                            : "border-border bg-background"
                        )}
                      >
                        {selected && <Check className="h-3 w-3" />}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="min-w-0 lg:col-span-4">
            <Card tone="soft" className="sticky top-24 space-y-4 p-4 sm:space-y-5 sm:p-6">
              <h2 className="font-display text-xl font-medium text-brand sm:text-2xl">
                Appointment summary
              </h2>
              {selectedServices.length === 0 ? (
                <p className="text-xs text-text-muted sm:text-sm">
                  Tap one or more services to see your total duration and in-salon rate.
                </p>
              ) : (
                <ul className="space-y-1.5 text-xs sm:space-y-2 sm:text-sm">
                  {selectedServices.map((s) => (
                    <li key={s.id} className="flex justify-between gap-2">
                      <span>{s.name}</span>
                      <span className="font-medium text-brand">{formatCurrency(s.priceCents)}</span>
                    </li>
                  ))}
                </ul>
              )}
              <div className="border-t border-border pt-3 text-xs space-y-1 sm:pt-4 sm:text-sm">
                <div className="flex justify-between">
                  <span className="text-text-muted">Total duration</span>
                  <span className="font-medium text-text">{formatDuration(totalDuration)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-text-muted">Pay in salon</span>
                  <span className="font-medium text-brand">{formatCurrency(totalPrice)}</span>
                </div>
              </div>
              <Button
                type="button"
                variant="primary"
                size="lg"
                className="w-full"
                disabled={selectedServiceIds.length === 0}
                onClick={() => setStep(2)}
              >
                Choose date &amp; time
              </Button>
            </Card>
          </div>
        </div>
      )}

      {/* STEP 2: Date & Time */}
      {step === 2 && (
        <div className="mx-auto max-w-3xl space-y-4 sm:space-y-6">
          <h1 className="font-display text-2xl font-medium text-brand sm:text-4xl">
            Select date &amp; time
          </h1>

          <Card tone="soft" className="p-4 sm:p-6 space-y-4">
            <div className="w-full sm:max-w-xs space-y-1.5">
              <Label htmlFor="booking-date">Preferred date</Label>
              <Input
                id="booking-date"
                type="date"
                min={todayDateStr}
                max={maxBookingDateStr}
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
              />
              <p className="text-[11px] text-text-muted">
                Open for today and the next 2 days ({SALON_CONFIG.hoursSummary}, Ohio time).
              </p>
            </div>

            {loadingSlots ? (
              <p className="text-sm text-text-muted">Checking real-time availability...</p>
            ) : availability && !availability.available ? (
              <div className="rounded-2xl border border-blush-deep bg-blush/50 p-4 sm:p-5 space-y-3">
                <p className="text-sm font-medium text-brand">
                  No online openings on {selectedDate} ({availability.disabledReason || "Unavailable"})
                </p>
                {waitlistJoined ? (
                  <p className="text-xs text-success font-medium">
                    You are on the waitlist for {selectedDate}. We will email you if a spot opens!
                  </p>
                ) : (
                  <Button type="button" variant="secondary" size="sm" onClick={handleJoinWaitlist}>
                    Join waitlist for {selectedDate}
                  </Button>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-4 sm:gap-2 md:grid-cols-5">
                {availability?.slots.map((slot) => {
                  const active = selectedSlot?.startTimeIso === slot.startTimeIso;
                  return (
                    <button
                      key={`${slot.startTimeIso}-${slot.staffId}`}
                      type="button"
                      onClick={() => setSelectedSlot(slot)}
                      className={cn(
                        "rounded-xl border px-2 py-2 text-center text-xs font-medium transition-colors cursor-pointer sm:rounded-2xl sm:px-3 sm:py-2.5 sm:text-sm",
                        active
                          ? "border-brand bg-brand text-white"
                          : "border-border bg-background text-brand hover:bg-blush/50"
                      )}
                    >
                      {slot.label}
                    </button>
                  );
                })}
              </div>
            )}
          </Card>

          <div className="flex justify-between pt-1">
            <Button type="button" variant="secondary" onClick={() => setStep(1)}>
              Back
            </Button>
            <Button
              type="button"
              variant="primary"
              disabled={!selectedSlot}
              onClick={() => setStep(3)}
            >
              Continue
            </Button>
          </div>
        </div>
      )}

      {/* STEP 3: Customer Login / Notes */}
      {step === 3 && (
        <div className="mx-auto max-w-2xl space-y-4 sm:space-y-6">
          <h1 className="font-display text-2xl font-medium text-brand sm:text-4xl">
            Your details
          </h1>

          {!customer ? (
            clerkEnabled ? (
              <div className="space-y-4">
                <p className="text-sm text-text-muted">
                  Sign in or create an account to reserve your appointment.
                </p>
                <ClerkCustomerSignIn
                  redirectTo="/book"
                  onSignedIn={async () => {
                    const res = await fetch("/api/account");
                    if (res.ok) {
                      const json = (await res.json()) as { customer: CustomerInfo };
                      if (json.customer) {
                        setCustomer(json.customer);
                        setPhoneInput(json.customer.phone || "");
                      }
                    }
                  }}
                />
              </div>
            ) : (
              <Card tone="white" className="p-4 sm:p-7 space-y-4">
                <p className="text-sm text-text-muted">
                  Verify your email with a quick 6-digit code to reserve your appointment.
                </p>
                <CustomerOtpLogin
                  requireName
                  defaultEmail={prefillEmail}
                  onSuccess={(c) => {
                    setCustomer(c);
                    setPhoneInput(c.phone || "");
                  }}
                />
              </Card>
            )
          ) : (
            <Card tone="white" className="p-4 sm:p-7 space-y-4 sm:space-y-5">
              <div className="flex items-center justify-between border-b border-border pb-4">
                <div>
                  <p className="text-sm font-medium text-brand">{customer.name}</p>
                  <p className="text-xs text-text-muted">{customer.email}</p>
                </div>
                <Badge variant="success">Signed in</Badge>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="booking-phone">Phone number (so the salon can reach you)</Label>
                <Input
                  id="booking-phone"
                  type="tel"
                  value={phoneInput}
                  onChange={(e) => setPhoneInput(e.target.value)}
                  placeholder="(614) 555-0123"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="booking-notes">Appointment notes (optional)</Label>
                <Textarea
                  id="booking-notes"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Sensitivities, preferences, or anything we should know..."
                />
              </div>

              <div className="flex justify-between pt-2">
                <Button type="button" variant="secondary" onClick={() => setStep(2)}>
                  Back
                </Button>
                <Button
                  type="button"
                  variant="primary"
                  disabled={savingPhone}
                  onClick={async () => {
                    const trimmed = phoneInput.trim();
                    if (trimmed && trimmed !== (customer.phone || "")) {
                      setSavingPhone(true);
                      await fetch("/api/account", {
                        method: "PATCH",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ name: customer.name, phone: trimmed }),
                      }).catch(() => {});
                      setCustomer((prev) => (prev ? { ...prev, phone: trimmed } : prev));
                      setSavingPhone(false);
                    }
                    setStep(4);
                  }}
                >
                  {savingPhone ? "Saving..." : "Review & submit"}
                </Button>
              </div>
            </Card>
          )}
        </div>
      )}

      {/* STEP 4: Review + Per-Booking OTP */}
      {step === 4 && selectedSlot && customer && (
        <div className="mx-auto max-w-2xl space-y-6">
          <h1 className="font-display text-4xl font-medium text-brand">
            Confirm your appointment
          </h1>

          <Card tone="blush" className="p-6 sm:p-7 space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-brand">Appointment summary</span>
              <span className="text-sm font-medium text-brand">
                {formatCurrency(totalPrice)} · pay in salon
              </span>
            </div>
            <p className="font-display text-3xl font-medium text-brand">
              {selectedServices.map((s) => s.name).join(" + ")}
            </p>
            <div className="flex flex-wrap gap-4 text-sm text-text-muted">
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="h-4 w-4 text-brand" />
                {selectedDate} at {selectedSlot.label}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Clock className="h-4 w-4 text-brand" />
                {formatDuration(totalDuration)}
              </span>
            </div>
          </Card>

          <Card tone="white" className="p-6 sm:p-7 space-y-5">
            {clerkEnabled ? (
              <div className="space-y-4">
                <div className="space-y-1">
                  <h2 className="font-display text-2xl font-medium text-brand">
                    Ready to submit request
                  </h2>
                  <p className="text-sm text-text-muted">
                    Signed in as <strong>{customer.email}</strong>. Tap below to send your appointment request to the salon.
                  </p>
                </div>
                {error && (
                  <p role="alert" className="text-sm text-danger">
                    {error}
                  </p>
                )}
                <div className="flex flex-wrap gap-3">
                  <Button
                    type="button"
                    variant="primary"
                    size="lg"
                    disabled={confirming}
                    onClick={() => void handleConfirmBooking()}
                  >
                    {confirming ? "Submitting..." : "Confirm booking request"}
                  </Button>
                  <Button type="button" variant="secondary" onClick={() => setStep(3)}>
                    Back
                  </Button>
                </div>
              </div>
            ) : (
              <>
                <div className="space-y-1">
                  <h2 className="font-display text-2xl font-medium text-brand">
                    Final email verification
                  </h2>
                  <p className="text-sm text-text-muted">
                    We send a fresh 6-digit code to <strong>{customer.email}</strong> before confirming every appointment.
                  </p>
                </div>

                {!bookingCodeSent ? (
                  <div className="flex flex-wrap gap-3">
                    <Button
                      type="button"
                      variant="primary"
                      size="lg"
                      disabled={sendingCode}
                      onClick={handleSendBookingOtp}
                    >
                      {sendingCode ? "Sending code..." : "Send verification code"}
                    </Button>
                    <Button type="button" variant="secondary" onClick={() => setStep(3)}>
                      Back
                    </Button>
                  </div>
                ) : (
                  <form onSubmit={handleConfirmBooking} className="space-y-5">
                    <OtpInput value={bookingCode} onChange={setBookingCode} disabled={confirming} />
                    {error && (
                      <p role="alert" className="text-sm text-danger">
                        {error}
                      </p>
                    )}
                    <div className="flex flex-wrap items-center gap-3">
                      <Button
                        type="submit"
                        variant="primary"
                        size="lg"
                        disabled={confirming || bookingCode.length < 6}
                      >
                        {confirming ? "Confirming..." : "Confirm booking"}
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        disabled={cooldown > 0 || sendingCode}
                        onClick={handleSendBookingOtp}
                      >
                        {cooldown > 0 ? `Resend in ${cooldown}s` : "Resend code"}
                      </Button>
                    </div>
                  </form>
                )}
              </>
            )}
          </Card>
        </div>
      )}

      {/* STEP 5: Confirmation */}
      {step === 5 && confirmation && (
        <Card tone="white" className="mx-auto max-w-2xl p-8 sm:p-10 space-y-6">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-blush text-brand">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <Badge
                variant={
                  confirmation.status === "CONFIRMED"
                    ? "success"
                    : confirmation.status === "DECLINED"
                      ? "danger"
                      : "warning"
                }
              >
                {confirmation.status === "CONFIRMED"
                  ? "Accepted · Booked"
                  : confirmation.status === "DECLINED"
                    ? "Request Rejected"
                    : "Request Sent"}
              </Badge>
              <p className="mt-1 text-xs font-mono text-text-muted">
                Reference: {confirmation.reference}
              </p>
            </div>
          </div>

          <h1 className="font-display text-3xl font-medium text-brand sm:text-4xl">
            {confirmation.status === "CONFIRMED"
              ? "Accepted! We look forward to seeing you."
              : confirmation.status === "DECLINED"
                ? "Request rejected"
                : "Your request is sent!"}
          </h1>
          {confirmation.status === "PENDING_APPROVAL" && (
            <div className="space-y-3">
              <p className="text-sm text-text-muted">
                The salon will review your request shortly. Once accepted, you&apos;ll receive an email confirmation and see the live update in <strong>My Account</strong>.
              </p>
              <div className="grid grid-cols-3 gap-2 rounded-2xl border border-warning/35 bg-warning/5 p-3 text-center text-[11px] sm:text-xs">
                <div className="font-semibold text-success">1. Request Sent ✓</div>
                <div className="font-semibold text-warning">2. Salon Reviewing ●</div>
                <div className="text-text-muted">3. Accepted / Rejected</div>
              </div>
            </div>
          )}

          <div className="rounded-2xl bg-surface-soft p-5 text-sm space-y-2">
            <p className="font-medium text-brand">
              {confirmation.items.map((i) => i.serviceNameSnapshot).join(" + ")}
            </p>
            <p className="text-text-muted">
              {new Date(confirmation.startTime).toLocaleString("en-US", {
                timeZone: SALON_CONFIG.timezone,
                weekday: "long",
                month: "long",
                day: "numeric",
                hour: "numeric",
                minute: "2-digit",
              })}{" "}
              · {formatDuration(confirmation.totalDurationMinutes)} ·{" "}
              {formatCurrency(confirmation.totalPriceCents)} (paid in salon)
            </p>
            <p className="text-text-muted">{SALON_CONFIG.address.full}</p>
          </div>

          <div className="flex flex-wrap gap-3">
            <Link href="/account" className={cn(buttonVariants({ variant: "primary", size: "md" }))}>
              Track live in My Account
            </Link>
            <a
              href={`/api/bookings/${confirmation.id}/ics${
                confirmation.manageToken ? `?token=${confirmation.manageToken}` : ""
              }`}
              className={cn(buttonVariants({ variant: "secondary", size: "md" }))}
            >
              Add to calendar (.ics)
            </a>
          </div>
        </Card>
      )}
    </div>
  );
}
