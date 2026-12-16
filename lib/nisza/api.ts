/**
 * Umowa między przeglądarką a /api/nisza/*: typy odpowiedzi i sprawdzanie zapytania.
 * Bez "server-only", bo typów używają obie strony.
 */

import { isUuid } from "../uuid";
import type { AnswerPercents, SubmittedRound } from "./live-stats";
import { NISZA_QUESTION_COUNT, type NiszaEdition, type NiszaHistogramBucket } from "./types";

/** GET /api/nisza/today */
export interface NiszaTodayResponse {
  /** UUID edycji w bazie, potrzebny do wysłania wyniku. */
  editionId: string;
  edition: NiszaEdition;
  totalPlayers: number;
}

/** Treść POST /api/nisza/submit */
export interface NiszaSubmitPayload {
  editionId: string;
  sessionId: string;
  rounds: SubmittedRound[];
}

/** Odpowiedź POST /api/nisza/submit */
export interface NiszaSubmitResponse {
  /** `false`, gdy ta sesja zapisała już wynik tej edycji. */
  inserted: boolean;
  totalPlayers: number;
  histogramBuckets: NiszaHistogramBucket[];
  answerPercents: AnswerPercents;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Sprawdza kształt zapytania; `null` = niepoprawne. Przepisuje tylko znane pola,
 * więc przysłane punkty są pomijane. Zgodność z edycją sprawdza potem verifySubmission.
 */
export function parseSubmitPayload(value: unknown): NiszaSubmitPayload | null {
  if (!isRecord(value)) return null;
  const { editionId, sessionId, rounds } = value;
  if (!isUuid(editionId) || !isUuid(sessionId)) return null;
  if (!Array.isArray(rounds) || rounds.length !== NISZA_QUESTION_COUNT) return null;

  const parsed: SubmittedRound[] = [];
  for (const round of rounds) {
    if (!isRecord(round)) return null;
    const { questionId, answerId } = round;
    if (!isUuid(questionId) || (answerId !== null && !isUuid(answerId))) return null;
    parsed.push({ questionId, answerId });
  }
  return { editionId, sessionId, rounds: parsed };
}
