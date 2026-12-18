import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

export const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap font-medium transition-all duration-200 disabled:pointer-events-none disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand cursor-pointer select-none",
  {
    variants: {
      variant: {
        primary:
          "rounded-full bg-brand text-primary-foreground hover:bg-brand-hover shadow-[var(--shadow-subtle)]",
        secondary:
          "rounded-full border border-brand bg-transparent text-brand hover:bg-blush/70",
        blush:
          "rounded-full bg-blush text-brand hover:bg-blush-deep/70",
        ghost:
          "rounded-full bg-transparent text-brand hover:bg-surface-soft",
        destructive:
          "rounded-full bg-danger text-white hover:opacity-90",
        link:
          "text-brand underline-offset-4 hover:underline p-0 h-auto",
      },
      size: {
        sm: "h-9 px-4 text-sm",
        md: "h-11 px-6 text-sm",
        lg: "h-12 px-7 text-base",
        icon: "h-10 w-10 rounded-full",
      },
    },
    defaultVariants: {
      variant: "primary",
      size: "md",
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, ...props }, ref) => {
    return (
      <button
        ref={ref}
        className={cn(buttonVariants({ variant, size }), className)}
        {...props}
      />
    );
  }
);
Button.displayName = "Button";
