import Link from "next/link";
import { CopyResultButton } from "@/components/game/copy-result-button";
import type { NiszaRoundResult } from "@/lib/nisza/game";
import { withLivePercents } from "@/lib/nisza/live-stats";
import { formatShareText, rarestPick, scorePercentile } from "@/lib/nisza/stats";
import { NISZA_MAX_SCORE, type NiszaEdition } from "@/lib/nisza/types";
import { cn } from "@/lib/utils";
import { RoundTiles } from "./round-tiles";
import { ScoreHistogram } from "./score-histogram";
import { StadiumProgress } from "./stadium-progress";
import { SummaryRound } from "./summary-round";
import { tierStyle } from "./tier-styles";

interface NiszaSummaryProps {
  score: number;
  /** `null`, gdy zapis nie zawiera czytelnych szczegółów — pokazujemy wtedy samą sumę. */
  rounds: readonly NiszaRoundResult[] | null;
  edition: NiszaEdition;
  /** Liczba zapisanych wyników tej edycji, razem z wynikiem gracza, jeśli już dotarł. */
  totalPlayers: number;
}

/** Podsumowanie dnia: wynik na tle innych graczy, 5 rozwijanych rund i kopiowanie wyniku. */
export function NiszaSummary({
  score,
  rounds: savedRounds,
  edition,
  totalPlayers,
}: NiszaSummaryProps) {
  // Jedyny gracz nie ma się z kim porównać: połowa własnego kubełka dałaby „Dalej niż 50%”.
  const percentile = totalPlayers > 1 ? scorePercentile(edition.histogramBuckets, score) : null;
  const rounds = savedRounds && withLivePercents(savedRounds, edition);
  const best = rounds && rarestPick(rounds);

  return (
    <div className="flex flex-col gap-4">
      <StadiumProgress score={score} variant="static" />

      <section className="flex flex-col items-center rounded-3xl border border-border bg-card px-4 py-7 text-center">
        <p className="text-sm text-muted-foreground">Dzisiejszy wynik</p>
        <p className="mt-2 font-display text-[3.5rem] leading-none font-extrabold tracking-tight tabular-nums font-condensed">
          {score}
          <span className="text-2xl text-muted-foreground"> / {NISZA_MAX_SCORE} pkt</span>
        </p>
        {rounds && rounds.length > 0 && (
          <div className="mt-5">
            <RoundTiles rounds={rounds} />
          </div>
        )}
        {best && (
          <p className="mt-3 text-sm text-balance text-muted-foreground">
            Najrzadszy wybór:{" "}
            <span className="font-semibold text-foreground">{best.answerName}</span> ·{" "}
            <span
              className={cn(
                "font-semibold whitespace-nowrap tabular-nums",
                tierStyle(best.tier).text,
              )}
            >
              +{best.points} pkt
            </span>
          </p>
        )}
        <div className="mt-5 w-full">
          <ScoreHistogram
            buckets={edition.histogramBuckets}
            score={score}
            percentile={percentile}
          />
        </div>
      </section>

      {rounds && rounds.length > 0 && (
        <ol
          aria-label="Twoje odpowiedzi"
          className="flex flex-col divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card"
        >
          {rounds.map((round) => (
            <SummaryRound
              key={round.questionId}
              round={round}
              question={edition.questions.find((q) => q.id === round.questionId)}
            />
          ))}
        </ol>
      )}

      <div className="mt-2 grid gap-3 sm:grid-cols-2">
        <div>
          <CopyResultButton
            text={formatShareText(edition.editionNumber, score, rounds, percentile)}
          />
        </div>
        <Link
          href="/"
          className="inline-flex h-12 w-full items-center justify-center rounded-full border border-border bg-card px-4 text-base font-semibold whitespace-nowrap outline-none transition-colors hover:bg-secondary focus-visible:ring-2 focus-visible:ring-ring"
        >
          Wróć na stronę główną
        </Link>
      </div>
    </div>
  );
}
