import * as React from "react";
import { cn } from "@/lib/utils";

interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  tone?: "white" | "soft" | "blush";
}

export function Card({
  className,
  tone = "white",
  ...props
}: CardProps) {
  return (
    <div
      className={cn(
        "rounded-[24px] border p-6 transition-shadow duration-200 shadow-[var(--shadow-subtle)]",
        tone === "white" && "border-border bg-card text-card-foreground",
        tone === "soft" && "border-border bg-surface-soft text-text",
        tone === "blush" && "border-blush-deep/50 bg-blush text-text",
        className
      )}
      {...props}
    />
  );
}

export function CardHeader({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("flex flex-col gap-1.5", className)} {...props} />;
}

export function CardTitle({
  className,
  ...props
}: React.HTMLAttributes<HTMLHeadingElement>) {
  return (
    <h3
      className={cn("font-display text-2xl font-medium text-brand leading-snug", className)}
      {...props}
    />
  );
}

export function CardDescription({
  className,
  ...props
}: React.HTMLAttributes<HTMLParagraphElement>) {
  return (
    <p className={cn("text-sm text-text-muted", className)} {...props} />
  );
}

export function CardContent({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("pt-4", className)} {...props} />;
}
