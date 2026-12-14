"use client";

import Link from "next/link";
import { Check } from "lucide-react";
import { useGameProgress } from "@/components/progress/use-game-progress";
import { useTodayKey } from "@/components/progress/use-today-key";
import type { GameId } from "@/lib/games";
import { getDayResult } from "@/lib/storage";

interface FeaturedGameActionProps {
  gameId: GameId;
  href: string;
}

/**
 * Przycisk karty gry flagowej. Gdy dzisiejsza gra jest już ukończona (localStorage),
 * pokazuje „Zobacz wynik” i krótki status z punktami. Przed wczytaniem zapisu — „Graj”,
 * tak jak w prerenderowanym HTML.
 */
export function FeaturedGameAction({ gameId, href }: FeaturedGameActionProps) {
  const progress = useGameProgress();
  const todayKey = useTodayKey();
  const today = progress && todayKey ? getDayResult(progress, gameId, todayKey) : null;

  return (
    <>
      <Link
        href={href}
        className="mt-7 inline-flex h-12 w-full max-w-xs items-center justify-center rounded-full bg-foreground text-base font-semibold text-background outline-none transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card"
      >
        {today ? "Zobacz wynik" : "Graj"}
      </Link>
      {today && (
        <p className="mt-3 flex items-center gap-1.5 text-sm text-muted-foreground">
          <Check className="size-4 text-nisza" strokeWidth={2.5} aria-hidden />
          <span>
            Ukończono dziś ·{" "}
            <span className="font-semibold text-foreground tabular-nums">{today.score} pkt</span>
          </span>
        </p>
      )}
    </>
  );
}
