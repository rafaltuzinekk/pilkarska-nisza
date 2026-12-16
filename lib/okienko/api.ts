/**
 * Umowa między przeglądarką a /api/okienko/*: typy odpowiedzi i sprawdzanie zapytań.
 * Bez "server-only", bo typów używają obie strony.
 */

import { isUuid } from "../uuid";
import type { GuessScore } from "./scoring";
import type { EditionStats, QuestionStats } from "./stats";
import { OKIENKO_MAX_GUESS, type OkienkoPublicQuestion, type OkienkoZone } from "./types";

/** GET /api/okienko/today: bez poprawnych wartości i ciekawostek. */
export interface OkienkoTodayResponse {
  editionId: string;
  editionNumber: number;
  /** "RRRR-MM-DD" w czasie polskim. */
  dateKey: string;
  questions: OkienkoPublicQuestion[];
  /** Gracze, którzy oddali co najmniej jeden strzał. */
  totalPlayers: number;
}

/** Treść POST /api/okienko/submit: jeden strzał. */
export interface OkienkoSubmitPayload {
  editionId: string;
  sessionId: string;
  questionId: string;
  guessValue: number;
}

/** Treść POST /api/okienko/result */
export type OkienkoResultPayload = Pick<OkienkoSubmitPayload, "editionId" | "sessionId">;

/** Odsłonięty wynik pytania, na które gracz już odpowiedział. */
export interface OkienkoRound extends Pick<GuessScore, "difference" | "ratio" | "direction"> {
  questionId: string;
  orderIndex: number;
  guess: number;
  correctValue: number;
  points: number;
  zone: OkienkoZone;
  zoneLabel: string;
  note: string | null;
  stats: QuestionStats;
}

export interface OkienkoProgress {
  totalScore: number;
  answeredCount: number;
  completed: boolean;
  /** `null`, dopóki gracz nie odpowie na wszystkie 5 pytań. */
  editionStats: EditionStats | null;
}

/** Odpowiedź POST /api/okienko/submit */
export interface OkienkoSubmitResponse extends OkienkoProgress {
  /** `false`, gdy na to pytanie był już strzał; `round` opisuje wtedy tamten, pierwszy strzał. */
  inserted: boolean;
  round: OkienkoRound;
}

/** Odpowiedź POST /api/okienko/result */
export interface OkienkoResultResponse extends OkienkoProgress {
  /** Dotychczasowe strzały w kolejności pytań; pusta lista, gdy gracz jeszcze nie zaczął. */
  rounds: OkienkoRound[];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Liczba całkowita od 0 do OKIENKO_MAX_GUESS. Tekst „16” odpada: przeglądarka wysyła liczbę. */
export function isValidGuess(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isInteger(value) &&
    value >= 0 &&
    value <= OKIENKO_MAX_GUESS
  );
}

/** `null` = niepoprawne zapytanie. */
export function parseResultPayload(value: unknown): OkienkoResultPayload | null {
  if (!isRecord(value)) return null;
  const { editionId, sessionId } = value;
  if (!isUuid(editionId) || !isUuid(sessionId)) return null;
  return { editionId, sessionId };
}

/** `null` = niepoprawne zapytanie. Przepisuje tylko znane pola, więc przysłane punkty są pomijane. */
export function parseSubmitPayload(value: unknown): OkienkoSubmitPayload | null {
  const target = parseResultPayload(value);
  if (!target || !isRecord(value)) return null;
  const { questionId, guessValue } = value;
  if (!isUuid(questionId) || !isValidGuess(guessValue)) return null;
  return { ...target, questionId, guessValue };
}
