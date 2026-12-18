import type { Metadata } from "next";
import { Sparkle, SparkleDivider, SparkleLoader } from "@/components/brand/sparkle";
import { Logo } from "@/components/brand/logo";
import { StoreStatusChip } from "@/components/brand/store-status-chip";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata: Metadata = {
  title: "Design System",
  description: "MK Salon & Spa brand tokens, typography, and UI components.",
  robots: { index: false, follow: false },
};

const COLOR_TOKENS = [
  { name: "Background", token: "--background", hex: "#FFFFFF", className: "bg-background border border-border" },
  { name: "Surface Soft", token: "--surface-soft", hex: "#FBF7F6", className: "bg-surface-soft border border-border" },
  { name: "Blush", token: "--blush", hex: "#F4DCDC", className: "bg-blush" },
  { name: "Blush Deep", token: "--blush-deep", hex: "#E9BFC0", className: "bg-blush-deep" },
  { name: "Brand (Teal)", token: "--brand", hex: "#2C4A4A", className: "bg-brand" },
  { name: "Brand Hover", token: "--brand-hover", hex: "#1F3636", className: "bg-brand-hover" },
  { name: "Text", token: "--text", hex: "#1F2F2F", className: "bg-text" },
  { name: "Text Muted", token: "--text-muted", hex: "#5F7373", className: "bg-text-muted" },
  { name: "Success", token: "--success", hex: "#3F8F6B", className: "bg-success" },
  { name: "Warning", token: "--warning", hex: "#C98A2B", className: "bg-warning" },
  { name: "Danger", token: "--danger", hex: "#C0504D", className: "bg-danger" },
  { name: "Info", token: "--info", hex: "#4A7A8C", className: "bg-info" },
];

export default function DesignSystemPage() {
  return (
    <div className="mx-auto max-w-6xl space-y-16 px-4 py-14 sm:px-6 lg:px-8">
      <header className="space-y-4">
        <Badge variant="blush">
          <Sparkle size={12} />
          <span>Design tokens &amp; UI kit</span>
        </Badge>
        <h1 className="font-display text-5xl font-medium text-brand sm:text-6xl">
          MK Salon &amp; Spa design system
        </h1>
        <p className="max-w-2xl text-base text-text-muted">
          Airy luxury-spa aesthetic anchored in crisp white surfaces, deep teal typography and actions, and soft blush accents.
        </p>
      </header>

      <SparkleDivider />

      {/* Brand Marks */}
      <section className="space-y-6">
        <h2 className="font-display text-3xl font-medium text-brand">Logo &amp; sparkle motif</h2>
        <div className="grid gap-6 md:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Light surface</CardTitle>
              <CardDescription>Default logo with SVG/text fallback when /brand/logo.png is absent.</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-wrap items-center justify-between gap-6">
              <Logo href="" />
              <SparkleLoader label="Checking availability" />
            </CardContent>
          </Card>

          <div className="rounded-[24px] bg-[#2C4A4A] p-6 text-white">
            <h3 className="font-display text-2xl font-medium text-white">Dark teal surface</h3>
            <p className="pt-1 text-sm text-white/75">Used in the footer and brand highlights.</p>
            <div className="pt-5">
              <Logo variant="light" href="" />
            </div>
          </div>
        </div>
      </section>

      {/* Color Tokens */}
      <section className="space-y-6">
        <h2 className="font-display text-3xl font-medium text-brand">Color palette</h2>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
          {COLOR_TOKENS.map((item) => (
            <div key={item.token} className="space-y-2 rounded-2xl border border-border p-3">
              <div className={`h-16 w-full rounded-xl ${item.className}`} />
              <div>
                <p className="text-sm font-medium text-text">{item.name}</p>
                <p className="text-xs text-text-muted">{item.hex}</p>
                <p className="text-[11px] text-text-muted/80 font-mono">{item.token}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Typography */}
      <section className="space-y-6">
        <h2 className="font-display text-3xl font-medium text-brand">Typography</h2>
        <Card tone="soft" className="space-y-6">
          <div>
            <p className="text-xs text-text-muted">Display / Cormorant Garamond</p>
            <p className="font-display text-5xl font-medium text-brand sm:text-6xl">
              Brows, lashes and facials, done with care.
            </p>
          </div>
          <div>
            <p className="text-xs text-text-muted">Quote / Cormorant Garamond Italic</p>
            <p className="font-display text-3xl italic text-brand">
              &ldquo;The best work looks like you on a very good day.&rdquo;
            </p>
          </div>
          <div>
            <p className="text-xs text-text-muted">Body / Jost</p>
            <p className="max-w-2xl text-base text-text">
              Every appointment begins with a thoughtful consultation, gentle technique, and unhurried care—never rushed, never overdone.
            </p>
          </div>
        </Card>
      </section>

      {/* Buttons & Badges */}
      <section className="space-y-6">
        <h2 className="font-display text-3xl font-medium text-brand">Buttons &amp; status chips</h2>
        <Card className="space-y-6">
          <div className="flex flex-wrap items-center gap-3">
            <Button variant="primary">Book an appointment</Button>
            <Button variant="secondary">See the menu</Button>
            <Button variant="blush">Join waitlist</Button>
            <Button variant="ghost">Cancel</Button>
            <Button variant="destructive">Decline</Button>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Badge variant="default">Default</Badge>
            <Badge variant="teal">Confirmed</Badge>
            <Badge variant="blush">Signature service</Badge>
            <Badge variant="success">Verified</Badge>
            <Badge variant="warning">Pending approval</Badge>
            <Badge variant="danger">No-show</Badge>
            <Badge variant="info">Rescheduled</Badge>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <StoreStatusChip
              status={{
                mode: "OPEN",
                headline: "Open now",
                detail: null,
                waitMinutes: null,
                reopensAtLabel: null,
                bookingEnabledToday: true,
                bookingEnabledFuture: true,
              }}
            />
            <StoreStatusChip
              status={{
                mode: "BUSY",
                headline: "Busy · about 30 min wait",
                detail: null,
                waitMinutes: 30,
                reopensAtLabel: null,
                bookingEnabledToday: true,
                bookingEnabledFuture: true,
              }}
            />
            <StoreStatusChip
              status={{
                mode: "FULL",
                headline: "Fully booked today",
                detail: null,
                waitMinutes: 45,
                reopensAtLabel: null,
                bookingEnabledToday: false,
                bookingEnabledFuture: true,
              }}
            />
            <StoreStatusChip
              status={{
                mode: "CLOSED_NOW",
                headline: "Closed · opens Tue 10am",
                detail: null,
                waitMinutes: null,
                reopensAtLabel: "Opens Tue 10am",
                bookingEnabledToday: false,
                bookingEnabledFuture: true,
              }}
            />
          </div>
        </Card>
      </section>

      {/* Cards & Form Inputs */}
      <section className="space-y-6">
        <h2 className="font-display text-3xl font-medium text-brand">Cards &amp; form controls</h2>
        <div className="grid gap-6 md:grid-cols-3">
          <Card tone="white">
            <CardHeader>
              <CardTitle>White surface</CardTitle>
              <CardDescription>Primary card on white/soft canvas.</CardDescription>
            </CardHeader>
            <CardContent>
              <Skeleton className="h-16 w-full" />
            </CardContent>
          </Card>

          <Card tone="blush">
            <CardHeader>
              <CardTitle>Blush accent</CardTitle>
              <CardDescription>Used sparingly for featured menus and quote cards.</CardDescription>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-text">Soft #F4DCDC background with deep teal headings.</p>
            </CardContent>
          </Card>

          <Card tone="soft">
            <CardHeader>
              <CardTitle>Form inputs</CardTitle>
              <CardDescription>Accessible focus ring in blush-deep / brand.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor="ds-email">Email address</Label>
                <Input id="ds-email" type="email" placeholder="claire@example.com" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ds-notes">Appointment notes</Label>
                <Textarea id="ds-notes" placeholder="Sensitive skin, prefer natural arch..." />
              </div>
            </CardContent>
          </Card>
        </div>
      </section>
    </div>
  );
}
