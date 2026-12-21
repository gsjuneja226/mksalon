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
    <div className="flex justify-center">
      <SignIn
        routing="hash"
        forceRedirectUrl={redirectTo}
        fallbackRedirectUrl={redirectTo}
        signUpForceRedirectUrl={redirectTo}
        signUpFallbackRedirectUrl={redirectTo}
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
