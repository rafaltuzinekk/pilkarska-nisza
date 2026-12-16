/** Przebieg gry W Okienko w przeglądarce: czysty reducer. Punkty i zapis są po stronie serwera. */

import type { OkienkoResultResponse, OkienkoRound, OkienkoSubmitResponse } from "./api";
import type { EditionStats } from "./stats";
import type { OkienkoPublicQuestion } from "./types";

/** Start → (pytanie → wynik pytania) × 5 → podsumowanie. */
export type OkienkoPhase = "intro" | "question" | "result" | "summary";

export interface OkienkoGameState {
  questions: readonly OkienkoPublicQuestion[];
  phase: OkienkoPhase;
  /** Pytanie na ekranie w fazach `question` i `result`. */
  index: number;
  /** Odsłonięte wyniki w kolejności pytań. */
  rounds: readonly OkienkoRound[];
  totalScore: number;
  editionStats: EditionStats | null;
  /** Na to pytanie był już wcześniej strzał (np. w drugiej karcie) i to on się liczy. */
  repeated: boolean;
}

export type OkienkoAction =
  | { type: "start" }
  | { type: "answered"; response: OkienkoSubmitResponse }
  /** `from` = pytanie, którego wynik był na ekranie; drugi taki sam klik niczego nie pomija. */
  | { type: "next"; from: number }
  /** Świeże statystyki z serwera. */
  | { type: "refresh"; result: OkienkoResultResponse };

/** Pierwsze pytanie bez strzału; -1, gdy wszystkie mają już wynik. */
export function nextQuestionIndex(
  questions: readonly OkienkoPublicQuestion[],
  rounds: readonly Pick<OkienkoRound, "questionId">[],
): number {
  return questions.findIndex((q) => !rounds.some((r) => r.questionId === q.id));
}

/** 0 strzałów → start, 1–4 → od razu kolejne pytanie, komplet → podsumowanie. */
export function createOkienkoGame(
  questions: readonly OkienkoPublicQuestion[],
  { rounds, totalScore, editionStats }: OkienkoResultResponse,
): OkienkoGameState {
  const next = nextQuestionIndex(questions, rounds);
  return {
    questions,
    phase: rounds.length === 0 ? "intro" : next === -1 ? "summary" : "question",
    index: Math.max(0, next),
    rounds,
    totalScore,
    editionStats,
    repeated: false,
  };
}

export function isFinished({ questions, rounds }: OkienkoGameState): boolean {
  return nextQuestionIndex(questions, rounds) === -1;
}

export function okienkoReducer(state: OkienkoGameState, action: OkienkoAction): OkienkoGameState {
  switch (action.type) {
    case "start":
      return state.phase === "intro" ? { ...state, phase: "question" } : state;

    case "answered": {
      const { round, totalScore, editionStats, inserted } = action.response;
      if (state.phase !== "question" || round.questionId !== state.questions[state.index].id) {
        return state;
      }
      return {
        ...state,
        phase: "result",
        rounds: [...state.rounds, round].sort((a, b) => a.orderIndex - b.orderIndex),
        totalScore,
        editionStats,
        repeated: !inserted,
      };
    }

    case "next": {
      if (state.phase !== "result" || action.from !== state.index) return state;
      const next = nextQuestionIndex(state.questions, state.rounds);
      return next === -1
        ? { ...state, phase: "summary" }
        : { ...state, phase: "question", index: next };
    }

    case "refresh": {
      const { rounds, totalScore, editionStats } = action.result;
      // Odpowiedź z mniejszą liczbą strzałów jest starsza niż to, co już widzi gracz.
      if (rounds.length < state.rounds.length) return state;
      return { ...state, rounds, totalScore, editionStats };
    }
  }
}
