/**
 * Zapis przebiegu bieżącej gry Niszy (osobno od wyników dni w lib/storage.ts).
 *
 * Dzięki niemu odświeżenie strony w trakcie gry wznawia ją od następnego pytania,
 * a przerwane pytanie zostaje zapisane jako 0 pkt (patrz roundsToPersist w game.ts).
 * Po ukończeniu 5. rundy wynik trafia do zapisu dnia, a przebieg jest usuwany.
 */

import { parseNiszaRounds, type NiszaRoundResult } from "./game";

export const NISZA_RUN_KEY = "pilkarska-nisza:nisza-run";
/** 2: id pytań i odpowiedzi to UUID z bazy; przebieg ze starymi id nie przeszedłby weryfikacji API. */
export const NISZA_RUN_VERSION = 2;

export interface NiszaRun {
  version: typeof NISZA_RUN_VERSION;
  dateKey: string;
  editionNumber: number;
  rounds: NiszaRoundResult[];
}

// ─── Czyste funkcje ────────────────────────────────────────────────────────────

export function serializeNiszaRun(run: NiszaRun): string {
  return JSON.stringify(run);
}

/**
 * Odczytuje przebieg z surowego tekstu. Zwraca `null`, gdy brak danych, są uszkodzone
 * albo dotyczą innego dnia lub innej edycji (np. wczorajsza nieukończona gra).
 */
export function parseNiszaRun(
  raw: string | null | undefined,
  dateKey: string,
  editionNumber: number,
): NiszaRun | null {
  if (!raw) return null;
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof data !== "object" || data === null) return null;
  const run = data as Record<string, unknown>;
  if (run.version !== NISZA_RUN_VERSION) return null;
  if (run.dateKey !== dateKey || run.editionNumber !== editionNumber) return null;
  const rounds = parseNiszaRounds(run.rounds);
  if (!rounds) return null;
  return { version: NISZA_RUN_VERSION, dateKey, editionNumber, rounds };
}

// ─── Warstwa przeglądarki (nigdy nie rzuca) ────────────────────────────────────

function getStorage(): Storage | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function readNiszaRun(dateKey: string, editionNumber: number): NiszaRun | null {
  try {
    return parseNiszaRun(getStorage()?.getItem(NISZA_RUN_KEY), dateKey, editionNumber);
  } catch {
    return null;
  }
}

export function writeNiszaRun(run: Omit<NiszaRun, "version">): void {
  try {
    getStorage()?.setItem(NISZA_RUN_KEY, serializeNiszaRun({ version: NISZA_RUN_VERSION, ...run }));
  } catch {
    // Brak miejsca / tryb prywatny — gra działa dalej, tylko bez wznawiania.
  }
}

export function clearNiszaRun(): void {
  try {
    getStorage()?.removeItem(NISZA_RUN_KEY);
  } catch {
    // jw.
  }
}
