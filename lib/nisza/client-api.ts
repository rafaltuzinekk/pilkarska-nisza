/** Zapytania przeglądarki do /api/nisza/*. Każdy problem (sieć, limit czasu, błąd serwera) to wyjątek. */

import type { NiszaSubmitPayload, NiszaSubmitResponse, NiszaTodayResponse } from "./api";

const TIMEOUT_MS = 10_000;

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const response = await fetch(url, { cache: "no-store", ...init, signal: controller.signal });
    if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
    return (await response.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

export function fetchNiszaToday(): Promise<NiszaTodayResponse> {
  return requestJson<NiszaTodayResponse>("/api/nisza/today");
}

export function submitNiszaResult(payload: NiszaSubmitPayload): Promise<NiszaSubmitResponse> {
  return requestJson<NiszaSubmitResponse>("/api/nisza/submit", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
    // Wysyłka dokończy się nawet wtedy, gdy gracz od razu zamknie kartę.
    keepalive: true,
  });
}
