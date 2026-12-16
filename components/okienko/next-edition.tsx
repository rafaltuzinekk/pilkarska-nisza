"use client";

import { useNow } from "@/components/activity/use-now";
import { formatCountdown, msUntilWarsawMidnight, warsawDateKey } from "@/lib/time";

interface NextEditionProps {
  /** Dzień, na który wczytano edycję z podsumowania. */
  dayKey: string;
  onNewDay: (dayKey: string) => void;
}

/** Odliczanie do północy w Warszawie, a po niej przycisk wczytujący edycję nowego dnia. */
export function NextEdition({ dayKey, onNewDay }: NextEditionProps) {
  const now = useNow(1000);
  const currentDay = now && warsawDateKey(now);

  if (currentDay && currentDay > dayKey) {
    return (
      <button
        type="button"
        onClick={() => onNewDay(currentDay)}
        className="inline-flex h-12 w-full items-center justify-center rounded-full bg-okienko text-base font-semibold text-background outline-none transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
      >
        Przejdź do nowej edycji
      </button>
    );
  }

  return (
    <div className="flex items-center justify-between rounded-2xl border border-border bg-card px-4 py-3">
      <span className="text-sm text-muted-foreground">Kolejna edycja za</span>
      <time className="font-display text-xl font-semibold tabular-nums">
        {now ? formatCountdown(msUntilWarsawMidnight(now)) : "--:--:--"}
      </time>
    </div>
  );
}
