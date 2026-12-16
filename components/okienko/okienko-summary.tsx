"use client";

import Link from "next/link";
import { CopyResultButton } from "@/components/game/copy-result-button";
import type { OkienkoTodayResponse } from "@/lib/okienko/api";
import { formatOkienkoShareText } from "@/lib/okienko/format";
import type { OkienkoGameState } from "@/lib/okienko/game";
import { scoreColor } from "@/lib/okienko/score-color";
import { OKIENKO_MAX_SCORE } from "@/lib/okienko/types";
import { NextEdition } from "./next-edition";
import { SummaryRound } from "./summary-round";

interface OkienkoSummaryProps {
  state: OkienkoGameState;
  edition: OkienkoTodayResponse;
  dayKey: string;
  onNewDay: (dayKey: string) => void;
}

/** Podsumowanie edycji. Renderowane dopiero po odpowiedzi API, więc zawsze w przeglądarce. */
export function OkienkoSummary({ state, edition, dayKey, onNewDay }: OkienkoSummaryProps) {
  const { rounds, totalScore, editionStats, questions } = state;
  const percentile = editionStats?.percentile ?? null;
  const shareText = formatOkienkoShareText({
    editionNumber: edition.editionNumber,
    totalScore,
    rounds,
    percentile,
    url: `${window.location.origin}/okienko`,
  });

  return (
    <div className="flex flex-col gap-4">
      <section className="flex flex-col items-center rounded-3xl border border-border bg-card px-4 py-7 text-center">
        <h1 className="text-sm text-muted-foreground">
          W Okienko · Edycja #{edition.editionNumber}
        </h1>
        <p className="mt-2 font-display text-[3.5rem] leading-none font-extrabold tracking-tight tabular-nums font-condensed">
          {totalScore}
          <span className="text-2xl text-muted-foreground"> / {OKIENKO_MAX_SCORE} pkt</span>
        </p>
        <ol aria-label="Punkty w rundach" className="mt-5 flex justify-center gap-2">
          {rounds.map(({ questionId, orderIndex, points }) => (
            <li
              key={questionId}
              className="flex h-9 w-12 items-center justify-center rounded-lg text-sm font-bold tabular-nums"
              style={{ color: scoreColor(points), backgroundColor: scoreColor(points, 0.18) }}
            >
              <span className="sr-only">Pytanie {orderIndex}: </span>
              {points}
            </li>
          ))}
        </ol>
        {percentile === null ? (
          <p className="mt-5 text-sm text-balance text-muted-foreground">
            Porównanie z innymi pojawi się, gdy edycję ukończy kolejny gracz.
          </p>
        ) : (
          <p className="mt-5">
            Lepiej niż <span className="font-bold tabular-nums">{percentile}%</span> graczy
          </p>
        )}
      </section>

      <NextEdition dayKey={dayKey} onNewDay={onNewDay} />

      <ol
        aria-label="Twoje strzały"
        className="flex flex-col divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card"
      >
        {questions.map((question) => {
          const round = rounds.find((r) => r.questionId === question.id);
          return round && <SummaryRound key={question.id} round={round} question={question} />;
        })}
      </ol>

      <div className="mt-2 grid gap-3 sm:grid-cols-2">
        <div>
          <CopyResultButton label="Udostępnij wynik" text={shareText} />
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
