"use client";

import * as React from "react";
import Link from "next/link";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="mx-auto flex max-w-xl flex-col items-center justify-center px-4 py-28 text-center">
      <h1 className="font-display text-4xl font-medium text-brand">
        Something went wrong
      </h1>
      <p className="mt-3 text-sm text-text-muted">
        We encountered an unexpected error loading this page. Please try again.
      </p>
      <div className="mt-8 flex gap-3">
        <Button onClick={() => reset()} variant="primary">
          Try again
        </Button>
        <Link href="/" className={cn(buttonVariants({ variant: "secondary" }))}>
          Go home
        </Link>
      </div>
    </div>
  );
}
