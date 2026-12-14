"use client";

import { cn } from "@/lib/utils";
import {
  formatCountdown,
  lastWarsawDays,
  msUntilWarsawMidnight,
  warsawMonthName,
} from "@/lib/time";
import { useNow } from "./use-now";

const PLACEHOLDER_DAYS = Array.from({ length: 7 }, (_, i) => i);

/** Sekcja „Aktywność” w sidebarze: miesiąc, ostatnie 7 dni i licznik do północy (Europe/Warsaw). */
export function ActivityPanel() {
  const now = useNow(1000);
  const days = now ? lastWarsawDays(now, 7) : null;
  const month = now ? warsawMonthName(now) : null;
  const countdown = now ? formatCountdown(msUntilWarsawMidnight(now)) : "--:--:--";

  return (
    <section aria-labelledby="aktywnosc-heading" className="flex flex-col gap-4">
      <div className="flex items-baseline justify-between">
        <h2
          id="aktywnosc-heading"
          className="text-[0.6875rem] font-semibold tracking-[0.14em] text-muted-foreground uppercase"
        >
          Aktywność
        </h2>
        <span className="text-sm font-medium capitalize" aria-live="off">
          {month ?? " "}
        </span>
      </div>

      <ol className="grid grid-cols-7 gap-1.5" aria-label="Ostatnie 7 dni">
        {days
          ? days.map((d) => (
              <li key={d.key} className="flex flex-col items-center gap-1.5">
                <span className="text-[0.6875rem] text-muted-foreground">{d.weekdayShort}</span>
                <span
                  className={cn(
                    "flex size-8 items-center justify-center rounded-full border text-[0.8125rem] tabular-nums",
                    d.isToday
                      ? "border-nisza bg-nisza font-semibold text-background"
                      : "border-border text-muted-foreground",
                  )}
                  aria-current={d.isToday ? "date" : undefined}
                >
                  {d.day}
                </span>
              </li>
            ))
          : PLACEHOLDER_DAYS.map((i) => (
              <li key={i} className="flex flex-col items-center gap-1.5" aria-hidden>
                <span className="text-[0.6875rem]">&nbsp;</span>
                <span className="size-8 rounded-full border border-border" />
              </li>
            ))}
      </ol>

      <div className="flex items-center justify-between rounded-xl border border-border bg-card px-4 py-3">
        <span className="text-sm text-muted-foreground">Nowe pytania za</span>
        <time
          className="font-display text-xl font-semibold tabular-nums"
          aria-label={now ? `Nowe pytania za ${countdown}` : undefined}
        >
          {countdown}
        </time>
      </div>
    </section>
  );
}
