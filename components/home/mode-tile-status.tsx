"use client";

import { Check } from "lucide-react";
import { useTodayResult } from "@/components/progress/use-today-result";
import type { GameId } from "@/lib/games";

/** Druga linia kafelka aktywnego trybu: „Graj” albo punkty po dzisiejszej grze. */
export function ModeTileStatus({ gameId }: { gameId: GameId }) {
  const today = useTodayResult(gameId);
  if (!today) return <span className="text-sm text-muted-foreground">Graj</span>;

  return (
    <span className="flex items-center gap-1.5 text-sm">
      <Check className="size-4 text-nisza" strokeWidth={2.5} role="img" aria-label="Ukończono dziś" />
      <span className="font-semibold tabular-nums">{today.score} pkt</span>
    </span>
  );
}
