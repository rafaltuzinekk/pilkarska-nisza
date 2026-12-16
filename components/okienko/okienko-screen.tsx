"use client";

import { useState } from "react";
import { DevResetButton, GameShell, LoadError } from "@/components/game/screen-parts";
import { useTodayKey } from "@/components/progress/use-today-key";
import { clearNiszaSessionId } from "@/lib/nisza/session";
import { clearDayResult } from "@/lib/storage";
import { OkienkoGame } from "./okienko-game";
import { useOkienkoDay } from "./use-okienko-day";

/**
 * Ekran /okienko: szkielet, błąd z ponowieniem albo gra. O tym, czy gra zaczyna się od startu,
 * kolejnego pytania czy podsumowania, decyduje postęp z serwera (createOkienkoGame).
 */
export function OkienkoScreen() {
  const todayKey = useTodayKey();
  /** Dzień rozpoczętej gry: północ jej nie przerywa. Przed startem ekran sam zmienia edycję. */
  const [lockedDay, setLockedDay] = useState<string | null>(null);

  const dayKey = lockedDay ?? todayKey;
  const { status, data, reload } = useOkienkoDay(dayKey);

  // Gra rozpoczęta przed odświeżeniem strony. Zmiana stanu w renderze, zanim React coś narysuje.
  if (lockedDay === null && dayKey !== null && data && data.result.rounds.length > 0) {
    setLockedDay(dayKey);
  }

  if (dayKey === null || status === "loading") {
    return (
      <GameShell>
        <OkienkoSkeleton />
      </GameShell>
    );
  }
  if (!data) {
    return (
      <GameShell>
        <LoadError onRetry={reload} />
      </GameShell>
    );
  }

  const resetToday = () => {
    clearDayResult("w-okienko", data.today.dateKey);
    clearNiszaSessionId();
    setLockedDay(null);
    reload();
  };

  return (
    <GameShell>
      <OkienkoGame
        day={data}
        dayKey={dayKey}
        onStart={() => setLockedDay(dayKey)}
        onNewDay={setLockedDay}
      />
      <DevResetButton onReset={resetToday} />
    </GameShell>
  );
}

function OkienkoSkeleton() {
  return (
    <div aria-hidden className="flex animate-pulse flex-col gap-4">
      <div className="h-48 rounded-2xl bg-card" />
      <div className="h-16 rounded-xl bg-card" />
      <div className="h-12 rounded-full bg-card" />
    </div>
  );
}
