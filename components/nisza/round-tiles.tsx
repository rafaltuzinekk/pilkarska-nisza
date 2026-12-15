import type { NiszaRoundResult } from "@/lib/nisza/game";
import { NISZA_TIERS } from "@/lib/nisza/types";
import { cn } from "@/lib/utils";
import { tierStyle } from "./tier-styles";

/** Punkty kolejnych rund jako rząd kafelków w kolorach trafionych progów. */
export function RoundTiles({ rounds }: { rounds: readonly NiszaRoundResult[] }) {
  return (
    <ol aria-label="Punkty w rundach" className="flex justify-center gap-2">
      {rounds.map((round) => (
        <li
          key={round.questionId}
          className={cn(
            "flex h-9 w-12 items-center justify-center rounded-lg text-sm font-bold tabular-nums",
            tierStyle(round.tier).tile,
          )}
        >
          <span aria-hidden>{round.points}</span>
          <span className="sr-only">
            Runda {round.orderIndex}: {round.tier ? NISZA_TIERS[round.tier].label : "bez punktów"},{" "}
            {round.points} pkt
          </span>
        </li>
      ))}
    </ol>
  );
}
