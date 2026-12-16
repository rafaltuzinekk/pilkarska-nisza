/** Zapytania przeglądarki do /api/nisza/*. Każdy problem to wyjątek (patrz lib/request-json.ts). */

import { postJson, requestJson } from "../request-json";
import type { NiszaSubmitPayload, NiszaSubmitResponse, NiszaTodayResponse } from "./api";

export function fetchNiszaToday(): Promise<NiszaTodayResponse> {
  return requestJson<NiszaTodayResponse>("/api/nisza/today");
}

export function submitNiszaResult(payload: NiszaSubmitPayload): Promise<NiszaSubmitResponse> {
  return postJson<NiszaSubmitResponse>("/api/nisza/submit", payload, {
    // Wysyłka dokończy się nawet wtedy, gdy gracz od razu zamknie kartę.
    keepalive: true,
  });
}
