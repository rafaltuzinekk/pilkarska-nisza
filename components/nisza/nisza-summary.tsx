import Link from "next/link";
import type { NiszaRoundResult } from "@/lib/nisza/game";
import { sceneryForScore } from "@/lib/nisza/scenery";
import { NISZA_MAX_SCORE, type NiszaQuestion } from "@/lib/nisza/types";
import { cn } from "@/lib/utils";
import { TierBadge } from "./tier-badge";

interface NiszaSummaryProps {
  score: number;
  /** `null`, gdy zapis nie zawiera czytelnych szczegółów — pokazujemy wtedy samą sumę. */
  rounds: readonly NiszaRoundResult[] | null;
  questions: readonly NiszaQuestion[];
}

const END_LABELS: Record<NiszaRoundResult["endReason"], string> = {
  answered: "",
  timeout: "Brak odpowiedzi",
  abandoned: "Przerwano",
};

/**
 * Tymczasowe podsumowanie dnia: suma punktów i 5 odpowiedzi.
 * Histogram graczy i „Kopiuj wynik” dojdą w Sesji 2.4.
 */
export function NiszaSummary({ score, rounds, questions }: NiszaSummaryProps) {
  const categoryOf = (questionId: string) =>
    questions.find((q) => q.id === questionId)?.hintCategory ?? "Pytanie";

  return (
    <div className="flex flex-col gap-4">
      <section className="flex flex-col items-center rounded-3xl border border-border bg-card px-6 py-8 text-center">
        <p className="text-sm text-muted-foreground">Dzisiejszy wynik</p>
        <p className="mt-2 font-display text-[3.5rem] leading-none font-extrabold tracking-tight tabular-nums font-condensed">
          {score}
          <span className="text-2xl text-muted-foreground"> / {NISZA_MAX_SCORE} pkt</span>
        </p>
        <p className="mt-3 text-sm text-muted-foreground">
          Droga na Stadion:{" "}
          <span className="font-semibold text-foreground">{sceneryForScore(score).name}</span>
        </p>
      </section>

      {rounds && rounds.length > 0 && (
        <ol aria-label="Twoje odpowiedzi" className="flex flex-col divide-y divide-border rounded-2xl border border-border bg-card">
          {rounds.map((round) => (
            <li key={round.questionId} className="flex items-center gap-3 px-4 py-3">
              <span className="w-4 shrink-0 text-sm font-semibold text-muted-foreground tabular-nums">
                {round.orderIndex}
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-xs text-muted-foreground">{categoryOf(round.questionId)}</p>
                <p
                  className={cn(
                    "font-medium leading-snug break-words",
                    round.endReason !== "answered" && "text-muted-foreground",
                  )}
                >
                  {round.answerName ?? END_LABELS[round.endReason]}
                </p>
              </div>
              <TierBadge tier={round.tier} />
              <span className="w-14 shrink-0 text-right text-sm font-semibold tabular-nums">
                +{round.points}
              </span>
            </li>
          ))}
        </ol>
      )}

      <Link
        href="/"
        className="mx-auto mt-2 inline-flex h-12 w-full max-w-xs items-center justify-center rounded-full border border-border bg-card text-base font-semibold outline-none transition-colors hover:bg-secondary focus-visible:ring-2 focus-visible:ring-ring"
      >
        Wróć na stronę główną
      </Link>
    </div>
  );
}
