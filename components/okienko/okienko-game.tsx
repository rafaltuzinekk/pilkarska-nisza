"use client";

import { useEffect, useReducer, useRef } from "react";
import { getNiszaSessionId } from "@/lib/nisza/session";
import {
  fetchOkienkoResult,
  submitOkienkoGuess,
  type OkienkoDay,
} from "@/lib/okienko/client-api";
import { createOkienkoGame, isFinished, okienkoReducer } from "@/lib/okienko/game";
import { OKIENKO_MAX_SCORE } from "@/lib/okienko/types";
import { saveDayResult } from "@/lib/storage";
import { GuessForm } from "./guess-form";
import { OkienkoIntro } from "./okienko-intro";
import { OkienkoSummary } from "./okienko-summary";
import { QuestionCard } from "./question-card";
import { RoundResult } from "./round-result";

interface OkienkoGameProps {
  day: OkienkoDay;
  /** Dzień (czas polski), na który wczytano edycję. */
  dayKey: string;
  onStart: () => void;
  /** Gracz chce przejść z podsumowania do edycji nowego dnia. */
  onNewDay: (dayKey: string) => void;
}

/** Łączy reducer (lib/okienko/game.ts) z API, zapisem ukończonego dnia i widokiem. */
export function OkienkoGame({ day, dayKey, onStart, onNewDay }: OkienkoGameProps) {
  const { editionId, editionNumber, dateKey, questions } = day.today;
  const [state, dispatch] = useReducer(okienkoReducer, null, () =>
    createOkienkoGame(questions, day.result),
  );
  const { phase, index, rounds, totalScore } = state;
  const finished = isFinished(state);

  // Pod datą edycji, nie dzisiejszą: gra dokończona po północy to nadal tamta edycja.
  // Ponowny zapis niczego nie zmienia, więc działa też dla gry wczytanej z serwera.
  useEffect(() => {
    if (!finished) return;
    saveDayResult("w-okienko", dateKey, {
      score: totalScore,
      maxScore: OKIENKO_MAX_SCORE,
      completedAt: new Date().toISOString(),
      details: { editionNumber },
    });
  }, [finished, dateKey, totalScore, editionNumber]);

  // Każdy nowy krok zaczyna się od góry strony; pierwszy render niczego nie przewija.
  const step = `${phase}:${index}`;
  const shownStep = useRef(step);
  useEffect(() => {
    if (shownStep.current === step) return;
    shownStep.current = step;
    window.scrollTo({ top: 0 });
  }, [step]);

  const submitGuess = async (guessValue: number) => {
    const response = await submitOkienkoGuess({
      editionId,
      sessionId: getNiszaSessionId(),
      questionId: questions[index].id,
      guessValue,
    });
    dispatch({ type: "answered", response });
  };

  const goNext = () => {
    dispatch({ type: "next", from: index });
    if (!finished) return;
    // Przy pierwszych rundach mogło być mniej graczy. Bez odpowiedzi zostają tamte statystyki.
    fetchOkienkoResult({ editionId, sessionId: getNiszaSessionId() })
      .then((result) => dispatch({ type: "refresh", result }))
      .catch(() => {});
  };

  if (phase === "intro") {
    return (
      <OkienkoIntro
        editionNumber={editionNumber}
        dateKey={dateKey}
        onStart={() => {
          onStart();
          dispatch({ type: "start" });
        }}
      />
    );
  }

  if (phase === "summary") {
    return (
      <OkienkoSummary state={state} edition={day.today} dayKey={dayKey} onNewDay={onNewDay} />
    );
  }

  const question = questions[index];
  const round = rounds.find((r) => r.questionId === question.id);

  return (
    <div className="flex flex-col gap-4">
      <QuestionCard
        questions={questions}
        rounds={rounds}
        index={index}
        totalScore={totalScore}
        compact={phase === "result"}
      />
      {phase === "result" && round ? (
        <RoundResult
          key={question.id}
          round={round}
          question={question}
          repeated={state.repeated}
          isLast={finished}
          onNext={goNext}
        />
      ) : (
        <GuessForm key={question.id} unitLabel={question.unitLabel} onSubmit={submitGuess} />
      )}
    </div>
  );
}
