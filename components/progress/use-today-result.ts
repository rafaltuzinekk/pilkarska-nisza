"use client";

import type { GameId } from "@/lib/games";
import { getDayResult, type DayResult } from "@/lib/storage";
import { useGameProgress } from "./use-game-progress";
import { useTodayKey } from "./use-today-key";

/** Zapisany wynik dzisiejszej gry; `null`, gdy go nie ma albo zapis nie jest jeszcze wczytany. */
export function useTodayResult(gameId: GameId): DayResult | null {
  const progress = useGameProgress();
  const todayKey = useTodayKey();
  return progress && todayKey ? getDayResult(progress, gameId, todayKey) : null;
}
