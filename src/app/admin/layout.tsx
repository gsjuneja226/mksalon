import * as React from "react";
import Link from "next/link";
import { ClerkProvider, SignIn, SignOutButton } from "@clerk/nextjs";
import { auth as clerkAuth } from "@clerk/nextjs/server";
import { ALLOWED_OWNER_EMAIL, requireAdminSession } from "@/lib/auth/admin-auth";
import { AdminShell } from "@/components/admin/admin-shell";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const hasClerkKeys = Boolean(
    process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY && process.env.CLERK_SECRET_KEY
  );

  if (!hasClerkKeys) {
    return (
      <div className="mx-auto flex min-h-[70vh] max-w-lg items-center justify-center px-4 py-12">
        <Card tone="white" className="w-full p-6 sm:p-8 space-y-4 text-center">
          <h1 className="font-display text-3xl font-medium text-brand">
            Clerk Owner Auth Required
          </h1>
          <p className="text-sm text-text-muted">
            Add <code>NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY</code> and{" "}
            <code>CLERK_SECRET_KEY</code> to your environment variables to unlock the
            Owner panel for <strong>{ALLOWED_OWNER_EMAIL}</strong>.
          </p>
          <Link href="/" className="inline-block text-xs font-medium text-brand underline">
            ← Back to public site
          </Link>
        </Card>
      </div>
    );
  }

  const owner = await requireAdminSession();

  if (!owner) {
    const { userId } = await clerkAuth();

    return (
      <ClerkProvider>
        <div className="mx-auto flex min-h-[75vh] max-w-md flex-col items-center justify-center px-4 py-12">
          {userId ? (
            <Card tone="white" className="w-full p-6 sm:p-8 space-y-4 text-center">
              <h1 className="font-display text-3xl font-medium text-brand">
                Access Denied
              </h1>
              <p className="text-sm text-text-muted">
                This admin panel is restricted to the salon owner (
                <strong>{ALLOWED_OWNER_EMAIL}</strong>). Please sign out and sign in
                with the owner account.
              </p>
              <div className="flex items-center justify-center gap-3 pt-2">
                <SignOutButton redirectUrl="/admin">
                  <Button type="button" variant="primary" size="md">
                    Sign out &amp; switch account
                  </Button>
                </SignOutButton>
                <Link href="/" className="text-xs font-medium text-text-muted hover:text-text">
                  Home
                </Link>
              </div>
            </Card>
          ) : (
            <div className="w-full space-y-4 text-center">
              <div className="space-y-1">
                <h1 className="font-display text-3xl font-medium text-brand">
                  Owner Sign In
                </h1>
                <p className="text-xs text-text-muted">
                  Authorized for <strong>{ALLOWED_OWNER_EMAIL}</strong> only
                </p>
              </div>
              <div className="flex justify-center">
                <SignIn routing="hash" />
              </div>
            </div>
          )}
        </div>
      </ClerkProvider>
    );
  }

  return (
    <ClerkProvider>
      <AdminShell
        user={{
          name: owner.name,
          email: owner.email,
          role: owner.role,
        }}
      >
        {children}
      </AdminShell>
    </ClerkProvider>
  );
}
