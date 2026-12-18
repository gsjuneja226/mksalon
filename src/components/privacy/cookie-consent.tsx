"use client";

import * as React from "react";
import Link from "next/link";
import Script from "next/script";
import { Button } from "@/components/ui/button";

const CONSENT_KEY = "mk_cookie_consent_v1";

export function CookieConsentAndAnalytics({
  gaMeasurementId,
}: {
  gaMeasurementId?: string;
}) {
  const [consent, setConsent] = React.useState<"granted" | "denied" | null>(null);
  const [mounted, setMounted] = React.useState(false);

  React.useEffect(() => {
    setMounted(true);
    try {
      const stored = localStorage.getItem(CONSENT_KEY);
      if (stored === "granted" || stored === "denied") {
        setConsent(stored);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  function choose(choice: "granted" | "denied") {
    setConsent(choice);
    try {
      localStorage.setItem(CONSENT_KEY, choice);
    } catch {
      // ignore
    }
  }

  return (
    <>
      {consent === "granted" && gaMeasurementId && (
        <>
          <Script
            src={`https://www.googletagmanager.com/gtag/js?id=${gaMeasurementId}`}
            strategy="afterInteractive"
          />
          <Script id="ga4-init" strategy="afterInteractive">
            {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${gaMeasurementId}');`}
          </Script>
        </>
      )}

      {mounted && consent === null && (
        <div
          role="region"
          aria-label="Cookie preferences"
          className="fixed bottom-20 left-4 right-4 z-30 mx-auto max-w-xl rounded-[24px] border border-border bg-background p-5 shadow-[var(--shadow-soft)] md:bottom-6"
        >
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <p className="text-xs leading-relaxed text-text-muted">
              We use essential session cookies for booking verification and optional analytics cookies.{" "}
              <Link href="/privacy" className="text-brand underline underline-offset-4">
                Privacy Policy
              </Link>
              .
            </p>
            <div className="flex shrink-0 gap-2">
              <Button type="button" variant="ghost" size="sm" onClick={() => choose("denied")}>
                Essential only
              </Button>
              <Button type="button" variant="primary" size="sm" onClick={() => choose("granted")}>
                Accept all
              </Button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
