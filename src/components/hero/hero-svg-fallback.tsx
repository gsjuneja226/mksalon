import { cn } from "@/lib/utils";

export function HeroSvgFallback({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        "relative flex h-[320px] w-full items-center justify-center sm:h-[420px] lg:h-[480px]",
        className
      )}
      aria-hidden="true"
    >
      <div className="relative flex h-64 w-64 items-center justify-center rounded-full bg-blush/90 shadow-[var(--shadow-soft)] sm:h-80 sm:w-80">
        {/* Orbiting pearl ring accent */}
        <div className="absolute inset-[-22px] rounded-full border border-blush-deep/50" />
        <div className="absolute -top-3 left-1/2 h-3 w-3 -translate-x-1/2 rounded-full bg-white shadow-sm" />
        <div className="absolute -bottom-2.5 left-1/3 h-2.5 w-2.5 rounded-full bg-white shadow-sm" />
        <div className="absolute top-1/3 -right-3 h-3.5 w-3.5 rounded-full bg-white shadow-sm" />
        <div className="absolute bottom-1/4 -left-2.5 h-2.5 w-2.5 rounded-full bg-blush-deep" />

        {/* Central extruded-style teal four-point sparkle */}
        <svg
          viewBox="0 0 120 120"
          className="h-36 w-36 text-brand drop-shadow-md animate-sparkle-float sm:h-44 sm:w-44"
          fill="currentColor"
        >
          <path d="M60 8C64.2 41.5 78.5 55.8 112 60C78.5 64.2 64.2 78.5 60 112C55.8 78.5 41.5 64.2 8 60C41.5 55.8 55.8 41.5 60 8Z" />
        </svg>
      </div>
    </div>
  );
}
