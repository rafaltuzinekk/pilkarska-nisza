"use client";

import { useState, type ReactNode } from "react";
import { useGameProgress } from "@/components/progress/use-game-progress";
import { useTodayKey } from "@/components/progress/use-today-key";
import { submitNiszaResult } from "@/lib/nisza/client-api";
import { parseNiszaDetails, type NiszaRoundResult } from "@/lib/nisza/game";
import { clearNiszaRun } from "@/lib/nisza/run";
import { clearNiszaSessionId, getNiszaSessionId } from "@/lib/nisza/session";
import { clearDayResult, getDayResult } from "@/lib/storage";
import { NiszaGame } from "./nisza-game";
import { NiszaSummary } from "./nisza-summary";
import { useNiszaToday } from "./use-nisza-today";

const IS_DEV = process.env.NODE_ENV === "development";

/**
 * Ekran /nisza. Wybiera, co pokazać:
 * - przed wczytaniem localStorage (prerender, hydracja) i edycji z API — szkielet;
 * - edycji nie udało się pobrać — komunikat z ponowieniem;
 * - dzisiejsza gra już zapisana (i nie rozgrywana w tej wizycie) — zapisany wynik, bez drugiej gry;
 * - w pozostałych przypadkach — arena gry.
 */
export function NiszaScreen() {
  const progress = useGameProgress();
  const todayKey = useTodayKey();
  /** Dzień, w którym kliknięto „Rozpocznij” — od tej chwili gra trzyma się tego dnia. */
  const [startedOn, setStartedOn] = useState<string | null>(null);
  /** Zwiększany przez [DEV] Reset — wymusza nowy montaż gry. */
  const [resetCount, setResetCount] = useState(0);

  const dateKey = startedOn ?? todayKey;
  const today = useNiszaToday(dateKey);

  if (!progress || !dateKey || today.status === "loading") {
    return <Shell><NiszaSkeleton /></Shell>;
  }
  if (!today.data) return <Shell><LoadError onRetry={today.reload} /></Shell>;

  const { editionId, edition, totalPlayers } = today.data;
  const saved = getDayResult(progress, "nisza", dateKey);

  // Wysyłka w tle: po odpowiedzi odświeża statystyki, a przy błędzie zostaje lokalne podsumowanie.
  const submitResult = async (rounds: readonly NiszaRoundResult[]) => {
    try {
      const stats = await submitNiszaResult({
        editionId,
        sessionId: getNiszaSessionId(),
        rounds: rounds.map(({ questionId, answerId }) => ({ questionId, answerId })),
      });
      today.applyStats(editionId, stats);
    } catch (error) {
      console.warn("Nie udało się wysłać wyniku Niszy.", error);
    }
  };

  const resetToday = () => {
    clearDayResult("nisza", dateKey);
    clearNiszaRun();
    clearNiszaSessionId();
    today.reload();
    setStartedOn(null);
    setResetCount((n) => n + 1);
  };

  return (
    <Shell>
      {saved && !startedOn ? (
        <NiszaSummary
          score={saved.score}
          rounds={parseNiszaDetails(saved.details)?.rounds ?? null}
          edition={edition}
          totalPlayers={totalPlayers}
        />
      ) : (
        <NiszaGame
          // Przed startem gra przełącza się na nowy dzień o północy; po starcie klucz się nie zmienia.
          key={`${resetCount}:${dateKey}`}
          edition={edition}
          totalPlayers={totalPlayers}
          dateKey={dateKey}
          onStart={() => setStartedOn(dateKey)}
          onFinish={submitResult}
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

function LoadError({ onRetry }: { onRetry: () => void }) {
  return (
    <section
      role="alert"
      className="flex flex-col items-center rounded-3xl border border-border bg-card px-6 py-9 text-center"
    >
      <h1 className="font-display text-[1.75rem] leading-tight font-extrabold tracking-tight text-balance font-condensed">
        Nie udało się wczytać gry
      </h1>
      <p className="mt-3 text-muted-foreground">Sprawdź połączenie z internetem.</p>
      <button
        type="button"
        onClick={onRetry}
        className="mt-7 inline-flex h-12 w-full max-w-xs items-center justify-center rounded-full bg-foreground text-base font-semibold text-background outline-none transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card"
      >
        Spróbuj ponownie
      </button>
    </section>
  );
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
