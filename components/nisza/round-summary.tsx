import type { NiszaRoundResult } from "@/lib/nisza/game";
import { cn } from "@/lib/utils";
import { TierBadge } from "./tier-badge";

const percentFormat = new Intl.NumberFormat("pl-PL", { maximumFractionDigits: 1 });

interface RoundSummaryProps {
  round: NiszaRoundResult;
  isLast: boolean;
  onNext: () => void;
}

/**
 * Wynik zakończonej rundy. Dalej przechodzi się wyłącznie przyciskiem (bez Entera i bez
 * autofocusu), więc szybkie podwójne wciśnięcie Entera nie pominie wyniku rundy.
 */
export function RoundSummary({ round, isLast, onNext }: RoundSummaryProps) {
  const answered = round.endReason === "answered";
  const golden = round.tier === "ZLOTA_PILKA";

  return (
    <section
      aria-live="polite"
      className={cn(
        "flex flex-col items-center gap-3 rounded-2xl border bg-card px-5 py-6 text-center",
        golden ? "border-okienko/60" : "border-border",
      )}
    >
      <p className="text-sm text-muted-foreground">
        {answered ? "Twoja odpowiedź" : "Czas minął"}
      </p>
      <p
        className={cn(
          "font-display text-[1.75rem] leading-tight font-extrabold tracking-tight font-condensed",
          !answered && "text-muted-foreground",
        )}
      >
        {round.answerName ?? "Brak odpowiedzi"}
      </p>

      <div className="flex items-center gap-3">
        <TierBadge tier={round.tier} />
        <span
          className={cn(
            "font-display text-xl font-extrabold tabular-nums",
            round.points > 0 ? (golden ? "text-okienko" : "text-nisza") : "text-muted-foreground",
          )}
        >
          +{round.points} pkt
        </span>
      </div>

      {round.priorPercent !== null && (
        <p className="text-sm text-muted-foreground">
          Tę odpowiedź podało{" "}
          <span className="font-semibold text-foreground tabular-nums">
            {percentFormat.format(round.priorPercent)}%
          </span>{" "}
          graczy
        </p>
      )}

      <button
        type="button"
        onClick={onNext}
        className="mt-3 inline-flex h-12 w-full max-w-xs items-center justify-center rounded-full bg-foreground text-base font-semibold text-background outline-none transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card"
      >
        {isLast ? "Zobacz wynik" : "Przejdź dalej"}
      </button>
    </section>
  );
}
