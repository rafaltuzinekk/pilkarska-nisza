"use client";

import { useEffect, useEffectEvent, useReducer, useRef } from "react";
import {
  createNiszaGame,
  NISZA_ANSWER_MS,
  NISZA_READ_MS,
  niszaReducer,
  roundsToPersist,
  totalScore,
  type NiszaDayDetails,
  type NiszaRoundResult,
} from "@/lib/nisza/game";
import { clearNiszaRun, readNiszaRun, writeNiszaRun } from "@/lib/nisza/run";
import {
  NISZA_MAX_SCORE,
  NISZA_QUESTION_COUNT,
  NISZA_READ_SECONDS,
  NISZA_SECONDS_PER_QUESTION,
  type NiszaEdition,
} from "@/lib/nisza/types";
import { saveDayResult } from "@/lib/storage";
import { AnswerForm } from "./answer-form";
import { NiszaSummary } from "./nisza-summary";
import { RoundClock } from "./round-clock";
import { RoundSummary } from "./round-summary";
import { StadiumProgress } from "./stadium-progress";

interface NiszaGameProps {
  edition: NiszaEdition;
  totalPlayers: number;
  /** Dzień gry ustalony przy montażu — północ w trakcie gry jej nie przerywa. */
  dateKey: string;
  /** Wywoływane przy „Rozpocznij” — od tej chwili ekran nie przełącza się na zapisany wynik. */
  onStart: () => void;
  /** Wywoływane raz, gdy znane są wszystkie rundy i wynik jest już zapisany lokalnie. */
  onFinish: (rounds: readonly NiszaRoundResult[]) => void;
}

/**
 * Arena Piłkarskiej Niszy: łączy czysty reducer (lib/nisza/game.ts) z zegarem,
 * localStorage i widokiem. Montowana wyłącznie w przeglądarce (po wczytaniu postępu),
 * więc leniwa inicjalizacja może od razu odczytać przerwany przebieg.
 */
export function NiszaGame({
  edition,
  totalPlayers,
  dateKey,
  onStart,
  onFinish,
}: NiszaGameProps) {
  const [state, dispatch] = useReducer(niszaReducer, null, () =>
    createNiszaGame(
      edition.questions,
      readNiszaRun(dateKey, edition.editionNumber)?.rounds ?? [],
    ),
  );
  const { phase, index, rounds, questions } = state;
  const score = totalScore(rounds);

  // Efekt zapisu działa kilka razy po ostatniej rundzie (zmiana fazy, Strict Mode, powrót na stronę).
  const finishReported = useRef(false);
  const reportFinish = useEffectEvent(() => {
    if (finishReported.current) return;
    finishReported.current = true;
    onFinish(rounds);
  });

  // Zapis po każdej zmianie fazy: przebieg (do wznowienia) albo — po 5. rundzie — wynik dnia.
  useEffect(() => {
    if (phase === "intro") return;
    if (rounds.length >= questions.length) {
      const details: NiszaDayDetails = { editionNumber: edition.editionNumber, rounds };
      saveDayResult("nisza", dateKey, {
        score: totalScore(rounds),
        maxScore: NISZA_MAX_SCORE,
        completedAt: new Date().toISOString(),
        details,
      });
      clearNiszaRun();
      reportFinish();
      return;
    }
    writeNiszaRun({
      dateKey,
      editionNumber: edition.editionNumber,
      rounds: roundsToPersist({ phase, index, rounds, questions }),
    });
  }, [phase, index, rounds, questions, dateKey, edition.editionNumber]);

  if (phase === "finished") {
    return (
      <NiszaSummary score={score} rounds={rounds} edition={edition} totalPlayers={totalPlayers} />
    );
  }

  if (phase === "intro") {
    const resumed = rounds.length > 0;
    return (
      <section className="flex flex-col items-center rounded-3xl border border-border bg-card px-6 py-9 text-center">
        <h1 className="font-display text-[2.25rem] leading-none font-extrabold tracking-tight font-condensed">
          Piłkarska Nisza
        </h1>
        <p className="mt-3 text-muted-foreground">
          {NISZA_QUESTION_COUNT} pytań · {NISZA_SECONDS_PER_QUESTION} sekund · Celuj w najrzadszą
          odpowiedź
        </p>
        {resumed ? (
          <p className="mt-5 text-sm text-muted-foreground">
            Przerwana gra: masz{" "}
            <span className="font-semibold text-foreground tabular-nums">{score} pkt</span>.
            Przerwane pytanie liczy się za 0 pkt.
          </p>
        ) : (
          <p className="mt-5 max-w-[34ch] text-sm text-muted-foreground">
            Przed każdym pytaniem masz {NISZA_READ_SECONDS} s na przeczytanie, potem rusza zegar.
          </p>
        )}
        <button
          type="button"
          onClick={() => {
            onStart();
            dispatch({ type: "start", now: performance.now() });
          }}
          className="mt-7 inline-flex h-12 w-full max-w-xs items-center justify-center rounded-full bg-foreground text-base font-semibold text-background outline-none transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card"
        >
          {resumed ? `Wznów — pytanie ${index + 1}/${questions.length}` : "Rozpocznij"}
        </button>
      </section>
    );
  }

  const question = questions[index];
  const lastRound = rounds[rounds.length - 1];

  return (
    <div className="flex flex-col gap-4">
      <StadiumProgress
        score={score}
        golden={phase === "roundResult" && lastRound?.tier === "ZLOTA_PILKA"}
      />

      <section className="flex flex-col gap-3 rounded-2xl border border-border bg-card px-5 py-5">
        <div className="flex items-center justify-between text-sm">
          <span className="font-semibold">
            Pytanie {index + 1}/{questions.length}
          </span>
          <span className="text-muted-foreground tabular-nums">
            <span className="font-semibold text-foreground">{score}</span> / {NISZA_MAX_SCORE} pkt
          </span>
        </div>
        <p className="text-xs font-semibold tracking-wider text-nisza uppercase">
          {question.hintCategory}
        </p>
        <h1 className="font-display text-[1.6rem] leading-tight font-bold tracking-tight text-balance">
          {question.prompt}
        </h1>
      </section>

      {phase === "roundResult" ? (
        <RoundSummary
          key={index}
          round={lastRound}
          isLast={index + 1 >= questions.length}
          onNext={() => dispatch({ type: "next", now: performance.now(), from: index })}
        />
      ) : (
        <div key={index} className="flex flex-col gap-3">
          {phase === "reading" ? (
            <RoundClock
              key="reading"
              mode="reading"
              target={state.readUntil}
              totalMs={NISZA_READ_MS}
              onDone={() => dispatch({ type: "beginAnswer", now: performance.now(), index })}
            />
          ) : (
            <RoundClock
              key="answering"
              mode="answering"
              target={state.deadline}
              totalMs={NISZA_ANSWER_MS}
              onDone={() => dispatch({ type: "timeout", now: performance.now(), index })}
            />
          )}
          <AnswerForm
            input={state.input}
            suggestion={state.suggestion}
            feedback={state.feedback}
            rejectCount={state.rejectCount}
            disabled={phase !== "question"}
            onInput={(value) => dispatch({ type: "input", value })}
            onSubmit={() => dispatch({ type: "submit", now: performance.now() })}
          />
        </div>
      )}
    </div>
  );
}
