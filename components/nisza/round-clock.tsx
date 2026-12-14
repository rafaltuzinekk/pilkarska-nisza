"use client";

import { NISZA_ANSWER_MS } from "@/lib/nisza/game";
import { cn } from "@/lib/utils";
import { useCountdown } from "./use-countdown";

/** Od ilu ms do końca zegar robi się czerwony. */
const WARNING_MS = 5_000;

interface RoundClockProps {
  /** reading — odliczanie 3..2..1 przed startem zegara; answering — 25 s na odpowiedź. */
  mode: "reading" | "answering";
  /** Moment końca bieżącego odliczania (ms z performance.now()). */
  target: number | null;
  /** Pełna długość odliczania w ms (wartość pokazywana przed pierwszą klatką). */
  totalMs: number;
  onDone: () => void;
}

/**
 * Slot zegara o stałej wysokości. Podczas czytania pokazuje „Przeczytaj pytanie… 3”
 * i pełny, wyciszony pasek (zegar odpowiedzi jeszcze stoi), potem licznik 0:25 i malejący pasek.
 * Montowany z kluczem rundy i fazy, więc każde odliczanie zaczyna się od zera.
 */
export function RoundClock({ mode, target, totalMs, onDone }: RoundClockProps) {
  const remaining = useCountdown(target, onDone);
  const left = remaining ?? totalMs;
  const seconds = Math.ceil(left / 1000);
  const reading = mode === "reading";
  const warning = !reading && left <= WARNING_MS;
  const fraction = reading ? 1 : Math.min(1, left / NISZA_ANSWER_MS);

  return (
    <div className="flex h-14 flex-col justify-center gap-2" role="timer" aria-label={reading ? "Czas na przeczytanie pytania" : "Pozostały czas"}>
      <div className="flex items-baseline justify-between">
        <span className="text-sm text-muted-foreground">
          {reading ? "Przeczytaj pytanie…" : "Czas na odpowiedź"}
        </span>
        <span
          className={cn(
            "font-display text-2xl leading-none font-extrabold tabular-nums transition-colors",
            reading && "text-muted-foreground",
            warning && "text-destructive",
          )}
        >
          {reading ? seconds : `0:${String(seconds).padStart(2, "0")}`}
        </span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-muted">
        <div
          className={cn(
            "h-full w-full origin-left rounded-full",
            reading ? "bg-foreground/25" : warning ? "bg-destructive" : "bg-foreground",
          )}
          style={{ transform: `scaleX(${fraction})` }}
        />
      </div>
    </div>
  );
}
