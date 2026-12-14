/**
 * Maszyna stanów rozgrywki Piłkarskiej Niszy (czysty reducer, bez Reacta i bez zegara).
 *
 * Przebieg jednej rundy:
 *   intro ──start──▶ reading (3 s, pole zablokowane) ──beginAnswer──▶ question (25 s)
 *   question ──submit (trafienie) / timeout──▶ roundResult ──next──▶ reading … ──▶ finished
 *
 * Czas zawsze przychodzi w akcji (`now`, w ms z performance.now()), dzięki czemu
 * logikę „1. / 2. Enter” i limit czasu da się sprawdzić w testach bez fałszywych zegarów.
 * Akcje czasowe niosą numer rundy, więc spóźnione lub zdublowane wywołania są ignorowane.
 */

import { matchAnswer } from "../fuzzyMatch";
import {
  isNiszaTier,
  NISZA_QUESTION_COUNT,
  NISZA_READ_SECONDS,
  NISZA_SECONDS_PER_QUESTION,
  type NiszaAnswer,
  type NiszaQuestion,
  type NiszaTier,
} from "./types";

export const NISZA_READ_MS = NISZA_READ_SECONDS * 1000;
export const NISZA_ANSWER_MS = NISZA_SECONDS_PER_QUESTION * 1000;

export type NiszaPhase = "intro" | "reading" | "question" | "roundResult" | "finished";

/** Wynik jednej rundy — w tej postaci trafia też do `details` zapisu dnia. */
export interface NiszaRoundResult {
  questionId: string;
  orderIndex: number;
  answerId: string | null;
  answerName: string | null;
  tier: NiszaTier | null;
  points: number;
  priorPercent: number | null;
  /** answered — trafienie; timeout — 0:00; abandoned — runda przerwana odświeżeniem strony. */
  endReason: "answered" | "timeout" | "abandoned";
}

export type NiszaFeedback = null | "suggest" | "rejected";

export interface NiszaGameState {
  questions: readonly NiszaQuestion[];
  /** Indeks bieżącego pytania (0–4); w fazie intro — pytanie, od którego gra ruszy. */
  index: number;
  phase: NiszaPhase;
  /** Koniec fazy czytania (ms, performance.now()). */
  readUntil: number | null;
  /** Koniec czasu na odpowiedź (ms, performance.now()). */
  deadline: number | null;
  input: string;
  /** Odpowiedź dopasowana przez alias/literówkę, czekająca na 2. Enter. */
  suggestion: NiszaAnswer | null;
  feedback: NiszaFeedback;
  /** Rośnie przy każdej odrzuconej odpowiedzi — sygnał do restartu animacji potrząśnięcia. */
  rejectCount: number;
  rounds: NiszaRoundResult[];
}

export type NiszaAction =
  | { type: "start"; now: number }
  | { type: "beginAnswer"; now: number; index: number }
  | { type: "input"; value: string }
  | { type: "submit"; now: number }
  | { type: "timeout"; now: number; index: number }
  | { type: "next"; now: number; from: number };

export function createNiszaGame(
  questions: readonly NiszaQuestion[],
  restoredRounds: readonly NiszaRoundResult[] = [],
): NiszaGameState {
  const rounds = restoredRounds.slice(0, questions.length);
  return {
    questions,
    index: Math.min(rounds.length, questions.length - 1),
    phase: rounds.length >= questions.length ? "finished" : "intro",
    readUntil: null,
    deadline: null,
    input: "",
    suggestion: null,
    feedback: null,
    rejectCount: 0,
    rounds,
  };
}

/** Wejście w fazę czytania pytania `index` — wspólne dla `start` i `next`. */
function enterReading(state: NiszaGameState, index: number, now: number): NiszaGameState {
  return {
    ...state,
    index,
    phase: "reading",
    readUntil: now + NISZA_READ_MS,
    deadline: null,
    input: "",
    suggestion: null,
    feedback: null,
    rejectCount: 0,
  };
}

function endRound(
  state: NiszaGameState,
  answer: NiszaAnswer | null,
  endReason: NiszaRoundResult["endReason"],
): NiszaGameState {
  const question = state.questions[state.index];
  const result: NiszaRoundResult = {
    questionId: question.id,
    orderIndex: question.orderIndex,
    answerId: answer?.id ?? null,
    answerName: answer?.canonicalName ?? null,
    tier: answer?.tier ?? null,
    points: answer?.points ?? 0,
    priorPercent: answer?.priorPercent ?? null,
    endReason,
  };
  return {
    ...state,
    phase: "roundResult",
    input: answer ? answer.canonicalName : state.input,
    suggestion: null,
    feedback: null,
    rounds: [...state.rounds, result],
  };
}

function isTimeUp(state: NiszaGameState, now: number): boolean {
  return state.deadline !== null && now >= state.deadline;
}

export function niszaReducer(state: NiszaGameState, action: NiszaAction): NiszaGameState {
  switch (action.type) {
    case "start":
      if (state.phase !== "intro") return state;
      return enterReading(state, state.rounds.length, action.now);

    case "beginAnswer":
      if (state.phase !== "reading" || action.index !== state.index) return state;
      if (state.readUntil === null || action.now < state.readUntil) return state;
      // Zegar liczymy od planowego końca czytania, a nie od chwili wywołania:
      // schowanie karty w trakcie czytania nie daje dodatkowego czasu.
      return { ...state, phase: "question", deadline: state.readUntil + NISZA_ANSWER_MS };

    case "input": {
      if (state.phase !== "question") return state;
      const keepSuggestion =
        state.suggestion !== null && action.value === state.suggestion.canonicalName;
      return {
        ...state,
        input: action.value,
        suggestion: keepSuggestion ? state.suggestion : null,
        feedback: keepSuggestion ? state.feedback : null,
      };
    }

    case "submit": {
      if (state.phase !== "question") return state;
      if (isTimeUp(state, action.now)) return endRound(state, null, "timeout");
      if (!state.input.trim()) return state;

      // 2. Enter bez zmiany tekstu zatwierdza sugestię.
      if (state.suggestion && state.input === state.suggestion.canonicalName) {
        return endRound(state, state.suggestion, "answered");
      }

      const match = matchAnswer(state.input, state.questions[state.index].answers);
      if (match.status === "exact") return endRound(state, match.answer, "answered");
      if (match.status === "suggest") {
        return {
          ...state,
          input: match.answer.canonicalName,
          suggestion: match.answer,
          feedback: "suggest",
        };
      }
      return { ...state, suggestion: null, feedback: "rejected", rejectCount: state.rejectCount + 1 };
    }

    case "timeout":
      if (state.phase !== "question" || action.index !== state.index) return state;
      if (!isTimeUp(state, action.now)) return state;
      return endRound(state, null, "timeout");

    case "next":
      if (state.phase !== "roundResult" || action.from !== state.index) return state;
      if (state.index + 1 >= state.questions.length) {
        return { ...state, phase: "finished", readUntil: null, deadline: null };
      }
      return enterReading(state, state.index + 1, action.now);
  }
}

export function totalScore(rounds: readonly NiszaRoundResult[]): number {
  return rounds.reduce((sum, round) => sum + round.points, 0);
}

/**
 * Rundy do zapisu przebiegu. W trakcie czytania i odpowiadania dopisujemy „pesymistycznie”
 * bieżące pytanie jako przerwane (0 pkt): odświeżenie strony nie pozwala zagrać go ponownie.
 */
export function roundsToPersist(
  state: Pick<NiszaGameState, "phase" | "index" | "rounds" | "questions">,
): NiszaRoundResult[] {
  if (state.phase !== "reading" && state.phase !== "question") return state.rounds;
  const question = state.questions[state.index];
  return [
    ...state.rounds,
    {
      questionId: question.id,
      orderIndex: question.orderIndex,
      answerId: null,
      answerName: null,
      tier: null,
      points: 0,
      priorPercent: null,
      endReason: "abandoned",
    },
  ];
}

// ─── Odczyt rund z localStorage ────────────────────────────────────────────────

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

const END_REASONS: readonly string[] = ["answered", "timeout", "abandoned"];

function parseRound(value: unknown): NiszaRoundResult | null {
  if (!isRecord(value)) return null;
  const { questionId, orderIndex, answerId, answerName, tier, points, priorPercent, endReason } =
    value;
  if (typeof questionId !== "string") return null;
  if (typeof orderIndex !== "number" || !Number.isInteger(orderIndex)) return null;
  if (answerId !== null && typeof answerId !== "string") return null;
  if (answerName !== null && typeof answerName !== "string") return null;
  if (tier !== null && !isNiszaTier(tier)) return null;
  if (typeof points !== "number" || !Number.isFinite(points) || points < 0) return null;
  if (priorPercent !== null && (typeof priorPercent !== "number" || !Number.isFinite(priorPercent))) {
    return null;
  }
  if (typeof endReason !== "string" || !END_REASONS.includes(endReason)) return null;
  return {
    questionId,
    orderIndex,
    answerId,
    answerName,
    tier,
    points,
    priorPercent,
    endReason: endReason as NiszaRoundResult["endReason"],
  };
}

/** Bezpieczny odczyt listy rund (z `details` lub zapisu przebiegu); `null`, gdy dane są wadliwe. */
export function parseNiszaRounds(value: unknown): NiszaRoundResult[] | null {
  if (!Array.isArray(value) || value.length > NISZA_QUESTION_COUNT) return null;
  const rounds: NiszaRoundResult[] = [];
  for (const item of value) {
    const round = parseRound(item);
    if (!round) return null;
    rounds.push(round);
  }
  return rounds;
}

/** Szczegóły dnia zapisywane w `DayResult.details`. */
export interface NiszaDayDetails extends Record<string, unknown> {
  editionNumber: number;
  rounds: NiszaRoundResult[];
}

export function parseNiszaDetails(value: unknown): NiszaDayDetails | null {
  if (!isRecord(value) || typeof value.editionNumber !== "number") return null;
  const rounds = parseNiszaRounds(value.rounds);
  return rounds ? { editionNumber: value.editionNumber, rounds } : null;
}
