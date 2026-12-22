"use client";

import * as React from "react";
import { SignIn, useClerk, useUser } from "@clerk/nextjs";
import { LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";

export function ClerkCustomerSignIn({
  redirectTo = "/account",
  onSignedIn,
}: {
  redirectTo?: string;
  onSignedIn: () => void;
}) {
  const { isSignedIn, isLoaded } = useUser();
  const notified = React.useRef(false);

  React.useEffect(() => {
    if (isLoaded && isSignedIn && !notified.current) {
      notified.current = true;
      onSignedIn();
    }
  }, [isLoaded, isSignedIn, onSignedIn]);

  if (isLoaded && isSignedIn) {
    return (
      <p className="py-4 text-center text-sm text-text-muted">
        Completing sign in...
      </p>
    );
  }

  return (
    <div className="flex w-full justify-center">
      <SignIn
        routing="hash"
        forceRedirectUrl={redirectTo}
        fallbackRedirectUrl={redirectTo}
        signUpForceRedirectUrl={redirectTo}
        signUpFallbackRedirectUrl={redirectTo}
        appearance={{
          elements: {
            rootBox: "w-full",
            cardBox: "w-full shadow-none border-0 bg-transparent",
            card: "w-full shadow-none border-0 bg-transparent p-0 gap-4",
            header: "hidden",
            headerTitle: "hidden",
            headerSubtitle: "hidden",
            socialButtonsBlockButton:
              "rounded-full border border-[#E8E2E0] bg-white hover:bg-[#F5F4F0] h-11 text-sm font-medium text-[#141414] shadow-none",
            formFieldInput:
              "rounded-2xl border border-[#E8E2E0] bg-white h-11 text-sm px-4 focus:border-[#141414] focus:ring-0",
            formButtonPrimary:
              "rounded-full bg-[#141414] hover:bg-black text-white shadow-none h-11 text-sm font-medium",
            footer: "bg-transparent border-t border-[#E8E2E0]/70 pt-4 mt-2",
            footerAction: "bg-transparent",
          },
        }}
      />
    </div>
  );
}

export function ClerkCustomerLogoutButton({
  onLoggedOut,
}: {
  onLoggedOut: () => void;
}) {
  const { signOut } = useClerk();
  const [signingOut, setSigningOut] = React.useState(false);

  return (
    <Button
      variant="secondary"
      size="sm"
      disabled={signingOut}
      onClick={async () => {
        setSigningOut(true);
        await fetch("/api/auth/customer/logout", { method: "POST" }).catch(() => {});
        await signOut({ redirectUrl: "/account" }).catch(() => {});
        onLoggedOut();
      }}
    >
      <LogOut className="h-4 w-4" aria-hidden="true" />
      <span>Log out</span>
    </Button>
  );
}
