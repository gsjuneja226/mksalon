import * as React from "react";
import { cn } from "@/lib/utils";

interface SparkleProps extends React.SVGProps<SVGSVGElement> {
  size?: number;
}

/**
 * Recurring four-point sparkle motif used in dividers, bullets, loaders, and brand marks.
 */
export function Sparkle({ size = 16, className, ...props }: SparkleProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={cn("inline-block shrink-0", className)}
      {...props}
    >
      <path d="M12 1.5C12.8 8.1 15.9 11.2 22.5 12C15.9 12.8 12.8 15.9 12 22.5C11.2 15.9 8.1 12.8 1.5 12C8.1 11.2 11.2 8.1 12 1.5Z" />
    </svg>
  );
}

export function SparkleDivider({ className }: { className?: string }) {
  return (
    <div
      className={cn("flex items-center justify-center gap-4 py-2", className)}
      aria-hidden="true"
    >
      <span className="h-px flex-1 bg-border" />
      <Sparkle size={14} className="text-blush-deep" />
      <span className="h-px flex-1 bg-border" />
    </div>
  );
}

export function SparkleLoader({
  label = "Loading",
  className,
}: {
  label?: string;
  className?: string;
}) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn("inline-flex items-center gap-2.5 text-sm text-text-muted", className)}
    >
      <Sparkle size={16} className="text-brand animate-sparkle-float" />
      <span>{label}</span>
    </div>
  );
}
