"use client";

import { useState } from "react";
import { DevResetButton, GameShell, LoadError } from "@/components/game/screen-parts";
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
    return <GameShell><NiszaSkeleton /></GameShell>;
  }
  if (!today.data) return <GameShell><LoadError onRetry={today.reload} /></GameShell>;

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
    <GameShell>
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

      <DevResetButton onReset={resetToday} />
    </GameShell>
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
