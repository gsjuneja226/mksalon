import Link from "next/link";
import { Sparkle } from "@/components/brand/sparkle";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export default function NotFound() {
  return (
    <div className="mx-auto flex max-w-xl flex-col items-center justify-center px-4 py-28 text-center">
      <div className="flex h-16 w-16 items-center justify-center rounded-full bg-blush text-brand">
        <Sparkle size={24} />
      </div>
      <h1 className="mt-6 font-display text-5xl font-medium text-brand">
        Page not found
      </h1>
      <p className="mt-3 text-sm text-text-muted">
        The page you are looking for may have moved or is no longer available.
      </p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Link href="/" className={cn(buttonVariants({ variant: "primary", size: "md" }))}>
          Return home
        </Link>
        <Link href="/book" className={cn(buttonVariants({ variant: "secondary", size: "md" }))}>
          Book an appointment
        </Link>
      </div>
    </div>
  );
}
