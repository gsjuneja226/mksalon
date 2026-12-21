"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LogOut, Calendar } from "lucide-react";
import { CustomerOtpLogin } from "@/components/auth/customer-otp-login";
import {
  ClerkCustomerLogoutButton,
  ClerkCustomerSignIn,
} from "@/components/auth/clerk-customer-auth";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { cn, formatCurrency, formatDuration } from "@/lib/utils";

interface BookingRow {
  id: string;
  reference: string;
  status: string;
  startTime: string;
  endTime: string;
  totalDurationMinutes: number;
  totalPriceCents: number;
  staff: { id: string; name: string } | null;
  items: { id: string; serviceNameSnapshot: string }[];
}

interface AccountData {
  customer: {
    id: string;
    email: string;
    name: string;
    phone: string | null;
    verifiedEmail: boolean;
    strikes: number;
    blocked: boolean;
  };
  bookings: BookingRow[];
}

const DEMO_ACCOUNT_DATA: AccountData = {
  customer: {
    id: "demo-customer-1",
    email: "claire.bennett@example.com",
    name: "Claire Bennett (Demo)",
    phone: "(614) 555-0148",
    verifiedEmail: true,
    strikes: 0,
    blocked: false,
  },
  bookings: [
    {
      id: "demo-bk-1",
      reference: "MK-2026-1042",
      status: "CONFIRMED",
      startTime: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString(),
      endTime: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000 + 60 * 60 * 1000).toISOString(),
      totalDurationMinutes: 60,
      totalPriceCents: 7700,
      staff: { id: "staff-mikky", name: "Mikky Kaur" },
      items: [{ id: "item-1", serviceNameSnapshot: "Eyebrow Lamination + Tint" }],
    },
    {
      id: "demo-bk-2",
      reference: "MK-2026-1018",
      status: "COMPLETED",
      startTime: new Date(Date.now() - 14 * 24 * 60 * 60 * 1000).toISOString(),
      endTime: new Date(Date.now() - 14 * 24 * 60 * 60 * 1000 + 60 * 60 * 1000).toISOString(),
      totalDurationMinutes: 60,
      totalPriceCents: 11100,
      staff: { id: "staff-mikky", name: "Mikky Kaur" },
      items: [{ id: "item-2", serviceNameSnapshot: "Hydra-Facial" }],
    },
  ],
};

function getBookingStatusDisplay(status: string): {
  label: string;
  variant: "success" | "warning" | "danger" | "default";
} {
  switch (status) {
    case "CONFIRMED":
      return { label: "Booked", variant: "success" };
    case "PENDING_APPROVAL":
      return { label: "Pending Approval", variant: "warning" };
    case "DECLINED":
      return { label: "Request Rejected", variant: "danger" };
    case "COMPLETED":
      return { label: "Completed", variant: "default" };
    case "CANCELLED_BY_CUSTOMER":
    case "CANCELLED_BY_ADMIN":
      return { label: "Cancelled", variant: "default" };
    default:
      return { label: status.replace(/_/g, " "), variant: "default" };
  }
}

export function AccountDashboard({
  initialData,
  clerkEnabled = false,
}: {
  initialData: AccountData | null;
  clerkEnabled?: boolean;
}) {
  const router = useRouter();
  const [data, setData] = React.useState<AccountData | null>(initialData);

  const refreshAccount = React.useCallback(async () => {
    const res = await fetch("/api/account");
    if (res.ok) {
      const json = (await res.json()) as AccountData;
      setData(json);
      router.refresh();
    }
  }, [router]);

  async function handleLogout() {
    await fetch("/api/auth/customer/logout", { method: "POST" });
    setData(null);
    router.refresh();
  }

  if (!data) {
    return (
      <div className="mx-auto max-w-xl">
        <Card tone="white" className="p-6 sm:p-10 space-y-6">
          <div className="space-y-2 text-center sm:text-left">
            <h1 className="font-display text-3xl font-medium text-text sm:text-4xl">
              Sign in or create an account
            </h1>
            <p className="text-sm text-text-muted">
              View upcoming visits, booking approval status, and reschedule or cancel appointments.
            </p>
          </div>
          {clerkEnabled ? (
            <ClerkCustomerSignIn onSignedIn={() => void refreshAccount()} />
          ) : (
            <CustomerOtpLogin
              onSuccess={() => {
                void refreshAccount();
              }}
            />
          )}
          <div className="border-t border-border pt-4 flex items-center justify-between gap-3">
            <span className="text-xs text-text-muted">Preview the member portal:</span>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setData(DEMO_ACCOUNT_DATA)}
            >
              Open Dummy Account
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  const now = new Date();
  const upcoming = data.bookings.filter(
    (b) =>
      new Date(b.startTime) >= now &&
      !["CANCELLED_BY_CUSTOMER", "CANCELLED_BY_ADMIN", "DECLINED", "EXPIRED"].includes(b.status)
  );
  const past = data.bookings.filter((b) => !upcoming.some((u) => u.id === b.id));

  return (
    <div className="mx-auto max-w-4xl space-y-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-3xl font-medium text-text sm:text-5xl">
            {data.customer.name}
          </h1>
          <p className="mt-1 text-sm text-text-muted">{data.customer.email}</p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <Link href="/book" className={cn(buttonVariants({ variant: "primary", size: "md" }))}>
            <Calendar className="h-4 w-4" aria-hidden="true" />
            <span>Book appointment</span>
          </Link>
          {clerkEnabled && !data.customer.id.startsWith("demo-") ? (
            <ClerkCustomerLogoutButton
              onLoggedOut={() => {
                setData(null);
                router.refresh();
              }}
            />
          ) : (
            <Button variant="secondary" size="md" onClick={handleLogout}>
              <LogOut className="h-4 w-4" aria-hidden="true" />
              <span>Log out</span>
            </Button>
          )}
        </div>
      </div>

      <section className="space-y-4">
        <h2 className="font-display text-2xl font-medium text-text sm:text-3xl">
          Upcoming appointments
        </h2>
        {upcoming.length === 0 ? (
          <Card tone="soft" className="p-6 text-sm text-text-muted">
            You have no upcoming appointments.{" "}
            <Link href="/book" className="font-medium text-text underline underline-offset-4">
              Book your next visit
            </Link>
            .
          </Card>
        ) : (
          <div className="space-y-3">
            {upcoming.map((b) => (
              <Card
                key={b.id}
                tone="white"
                className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2.5">
                    <span className="text-xs font-mono text-text-muted">{b.reference}</span>
                    {(() => {
                      const st = getBookingStatusDisplay(b.status);
                      return <Badge variant={st.variant}>{st.label}</Badge>;
                    })()}
                  </div>
                  <p className="font-display text-xl font-medium text-text sm:text-2xl">
                    {b.items.map((i) => i.serviceNameSnapshot).join(" + ")}
                  </p>
                  <p className="text-xs text-text-muted sm:text-sm">
                    {new Date(b.startTime).toLocaleString("en-US", {
                      weekday: "short",
                      month: "short",
                      day: "numeric",
                      hour: "numeric",
                      minute: "2-digit",
                    })}{" "}
                    · {formatDuration(b.totalDurationMinutes)} · {formatCurrency(b.totalPriceCents)}
                  </p>
                </div>
                {!b.id.startsWith("demo-") && (
                  <Link
                    href={`/book/manage/${b.id}`}
                    className={cn(buttonVariants({ variant: "secondary", size: "sm" }))}
                  >
                    Manage
                  </Link>
                )}
              </Card>
            ))}
          </div>
        )}
      </section>

      <section className="space-y-4">
        <h2 className="font-display text-2xl font-medium text-text sm:text-3xl">
          Past &amp; cancelled
        </h2>
        {past.length === 0 ? (
          <p className="text-sm text-text-muted">No past appointments yet.</p>
        ) : (
          <div className="space-y-3">
            {past.map((b) => (
              <Card key={b.id} tone="soft" className="flex items-center justify-between gap-4 p-4 sm:p-5">
                <div>
                  <p className="text-sm font-medium text-text">
                    {b.items.map((i) => i.serviceNameSnapshot).join(" + ")}
                  </p>
                  <p className="text-xs text-text-muted">
                    {new Date(b.startTime).toLocaleDateString("en-US", {
                      month: "short",
                      day: "numeric",
                      year: "numeric",
                    })}{" "}
                    · {b.reference}
                  </p>
                </div>
                {(() => {
                  const st = getBookingStatusDisplay(b.status);
                  return <Badge variant={st.variant}>{st.label}</Badge>;
                })()}
              </Card>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
