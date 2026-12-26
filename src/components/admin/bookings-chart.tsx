"use client";

export function BookingsChart({
  data,
}: {
  data: { day: string; bookings: number }[];
}) {
  const max = Math.max(1, ...data.map((d) => d.bookings));

  return (
    <div
      className="flex h-56 w-full items-end gap-2 pt-6 pb-2 sm:gap-3"
      role="img"
      aria-label="7-day bookings chart"
    >
      {data.map((item) => {
        const pct = item.bookings > 0 ? Math.max(8, Math.round((item.bookings / max) * 100)) : 3;
        return (
          <div
            key={item.day}
            className="flex h-full flex-1 flex-col items-center justify-end gap-1.5"
            title={`${item.day}: ${item.bookings} booking${item.bookings === 1 ? "" : "s"}`}
          >
            <span className="text-[11px] font-medium text-text-muted tabular-nums">
              {item.bookings}
            </span>
            <div className="flex w-full flex-1 items-end justify-center">
              <div
                className="w-full max-w-[44px] rounded-t-lg transition-all duration-300"
                style={{
                  height: `${pct}%`,
                  backgroundColor: item.bookings > 0 ? "#2C4A4A" : "#E8E2E0",
                }}
              />
            </div>
            <span className="text-xs text-text-muted whitespace-nowrap">
              {item.day}
            </span>
          </div>
        );
      })}
    </div>
  );
}
