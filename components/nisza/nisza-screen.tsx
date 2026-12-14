"use client";

import { useState, type ReactNode } from "react";
import { useGameProgress } from "@/components/progress/use-game-progress";
import { useTodayKey } from "@/components/progress/use-today-key";
import { parseNiszaDetails } from "@/lib/nisza/game";
import { clearNiszaRun } from "@/lib/nisza/run";
import type { NiszaEdition } from "@/lib/nisza/types";
import { clearDayResult, getDayResult } from "@/lib/storage";
import { NiszaGame } from "./nisza-game";
import { NiszaSummary } from "./nisza-summary";

const IS_DEV = process.env.NODE_ENV === "development";

/**
 * Ekran /nisza. Wybiera, co pokazać:
 * - przed wczytaniem localStorage (prerender, hydracja) — szkielet;
 * - dzisiejsza gra już zapisana (i nie rozgrywana w tej wizycie) — zapisany wynik, bez drugiej gry;
 * - w pozostałych przypadkach — arena gry.
 */
export function NiszaScreen({ edition }: { edition: NiszaEdition }) {
  const progress = useGameProgress();
  const todayKey = useTodayKey();
  /** Dzień, w którym kliknięto „Rozpocznij” — od tej chwili gra trzyma się tego dnia. */
  const [startedOn, setStartedOn] = useState<string | null>(null);
  /** Zwiększany przez [DEV] Reset — wymusza nowy montaż gry. */
  const [resetCount, setResetCount] = useState(0);

  if (!progress || !todayKey) return <Shell><NiszaSkeleton /></Shell>;

  const dateKey = startedOn ?? todayKey;
  const saved = getDayResult(progress, "nisza", dateKey);

  const resetToday = () => {
    clearDayResult("nisza", dateKey);
    clearNiszaRun();
    setStartedOn(null);
    setResetCount((n) => n + 1);
  };

  return (
    <Shell>
      {saved && !startedOn ? (
        <NiszaSummary
          score={saved.score}
          rounds={parseNiszaDetails(saved.details)?.rounds ?? null}
          questions={edition.questions}
        />
      ) : (
        <NiszaGame
          // Przed startem gra przełącza się na nowy dzień o północy; po starcie klucz się nie zmienia.
          key={`${resetCount}:${dateKey}`}
          edition={edition}
          dateKey={dateKey}
          onStart={() => setStartedOn(dateKey)}
        />
      )}

      {IS_DEV && (
        <button
          type="button"
          onClick={resetToday}
          className="mx-auto mt-8 rounded-md border border-dashed border-border px-3 py-1.5 font-mono text-xs text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
        >
          [DEV] Resetuj dzisiejszą grę
        </button>
      )}
    </Shell>
  );
}

function Shell({ children }: { children: ReactNode }) {
  return <div className="mx-auto flex w-full max-w-md flex-col px-4 py-6 md:py-10">{children}</div>;
}

function NiszaSkeleton() {
  return (
    <div aria-hidden className="flex animate-pulse flex-col gap-4">
      <div className="h-[138px] rounded-2xl bg-card md:h-[162px]" />
      <div className="h-44 rounded-2xl bg-card" />
      <div className="h-12 rounded-xl bg-card" />
    </div>
  );
}
