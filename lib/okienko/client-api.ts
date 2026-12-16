/** Zapytania przeglądarki do /api/okienko/*. Każdy problem to wyjątek (patrz lib/request-json.ts). */

import { HttpError, postJson, requestJson } from "../request-json";
import type {
  OkienkoResultPayload,
  OkienkoResultResponse,
  OkienkoSubmitPayload,
  OkienkoSubmitResponse,
  OkienkoTodayResponse,
} from "./api";

/** Postęp gracza, który nie oddał jeszcze żadnego strzału. */
export const EMPTY_RESULT: OkienkoResultResponse = {
  rounds: [],
  totalScore: 0,
  answeredCount: 0,
  completed: false,
  editionStats: null,
};

export function fetchOkienkoToday(): Promise<OkienkoTodayResponse> {
  return requestJson<OkienkoTodayResponse>("/api/okienko/today");
}

/**
 * Dotychczasowe strzały gracza. 404 to brak gry, a nie awaria: id sesji jest wspólne dla
 * wszystkich trybów, więc ma je też ktoś, kto grał dotąd tylko w Piłkarską Niszę.
 */
export async function fetchOkienkoResult(
  payload: OkienkoResultPayload,
): Promise<OkienkoResultResponse> {
  try {
    return await postJson<OkienkoResultResponse>("/api/okienko/result", payload);
  } catch (error) {
    if (error instanceof HttpError && error.status === 404) return EMPTY_RESULT;
    throw error;
  }
}

export function submitOkienkoGuess(payload: OkienkoSubmitPayload): Promise<OkienkoSubmitResponse> {
  return postJson<OkienkoSubmitResponse>("/api/okienko/submit", payload, {
    // Strzał zapisze się nawet wtedy, gdy gracz od razu zamknie kartę.
    keepalive: true,
  });
}

export interface OkienkoDay {
  today: OkienkoTodayResponse;
  result: OkienkoResultResponse;
}

/** Dzisiejsza edycja z postępem gracza. Bez id sesji (pierwsza wizyta) nie pyta o postęp. */
export async function loadOkienkoDay(sessionId: string | null): Promise<OkienkoDay> {
  const today = await fetchOkienkoToday();
  const result =
    sessionId === null
      ? EMPTY_RESULT
      : await fetchOkienkoResult({ editionId: today.editionId, sessionId });
  return { today, result };
}
