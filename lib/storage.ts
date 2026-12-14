/**
 * Zapis postępu gracza w localStorage (do czasu kont w Supabase).
 *
 * Cały stan to jeden wersjonowany obiekt JSON pod kluczem STORAGE_KEY:
 *
 *   {
 *     "version": 1,
 *     "games": {
 *       "nisza": {
 *         "2026-12-14": { "completedAt": "…ISO…", "score": 245, "maxScore": 500, "details": { … } }
 *       }
 *     }
 *   }
 *
 * Klucz dnia to data "RRRR-MM-DD" w czasie polskim (lib/time.ts → warsawDateKey).
 * Górna część pliku to czyste funkcje (testowane w Vitest), dolna — cienka warstwa
 * przeglądarkowa, która nigdy nie rzuca wyjątków (SSR, tryb prywatny, pełny dysk).
 */

import { GAME_IDS, type GameId } from "./games";
import { isDateKey, shiftDateKey } from "./time";

export const STORAGE_KEY = "pilkarska-nisza:progress";
export const STORAGE_VERSION = 1;
/** Zdarzenie wysyłane w tej samej karcie po zapisie (zdarzenie `storage` działa tylko między kartami). */
export const PROGRESS_EVENT = "pilkarska-nisza:progress-change";

/** Wynik jednego ukończonego dnia jednej gry. */
export interface DayResult<D extends Record<string, unknown> = Record<string, unknown>> {
  /** Moment ukończenia, ISO 8601. */
  completedAt: string;
  score: number;
  maxScore: number;
  /** Szczegóły zależne od gry, np. odpowiedzi i punkty 5 rund Piłkarskiej Niszy. */
  details?: D;
}

export type GameDays = Record<string, DayResult>;

export interface ProgressV1 {
  version: typeof STORAGE_VERSION;
  games: Partial<Record<GameId, GameDays>>;
}

export type Progress = ProgressV1;

export interface GameStats {
  played: number;
  /** Zaokrąglona średnia; `null`, gdy brak rozegranych gier. */
  averageScore: number | null;
  bestScore: number | null;
}

// ─── Czyste funkcje ────────────────────────────────────────────────────────────

export function emptyProgress(): Progress {
  return { version: STORAGE_VERSION, games: {} };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isGameId(value: string): value is GameId {
  return (GAME_IDS as readonly string[]).includes(value);
}

function parseDayResult(value: unknown): DayResult | null {
  if (!isRecord(value)) return null;
  const { completedAt, score, maxScore, details } = value;
  if (typeof completedAt !== "string" || Number.isNaN(Date.parse(completedAt))) return null;
  if (typeof score !== "number" || !Number.isFinite(score)) return null;
  if (typeof maxScore !== "number" || !Number.isFinite(maxScore)) return null;
  const result: DayResult = { completedAt, score, maxScore };
  if (isRecord(details)) result.details = details;
  return result;
}

/**
 * Odczytuje zapis z surowego tekstu. Nigdy nie rzuca: brak danych, uszkodzony JSON
 * lub nieznana wersja → pusty postęp. Pojedyncze wadliwe wpisy są pomijane, reszta zostaje.
 */
export function parseProgress(raw: string | null | undefined): Progress {
  if (!raw) return emptyProgress();

  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return emptyProgress();
  }

  // Miejsce na migracje: if (data.version === 1) data = migrateV1toV2(data) …
  if (!isRecord(data) || data.version !== STORAGE_VERSION || !isRecord(data.games)) {
    return emptyProgress();
  }

  const progress = emptyProgress();
  for (const [gameId, days] of Object.entries(data.games)) {
    if (!isGameId(gameId) || !isRecord(days)) continue;
    const validDays: GameDays = {};
    for (const [dateKey, entry] of Object.entries(days)) {
      if (!isDateKey(dateKey)) continue;
      const result = parseDayResult(entry);
      if (result) validDays[dateKey] = result;
    }
    if (Object.keys(validDays).length > 0) progress.games[gameId] = validDays;
  }
  return progress;
}

export function serializeProgress(progress: Progress): string {
  return JSON.stringify(progress);
}

export function getDayResult(
  progress: Progress,
  gameId: GameId,
  dateKey: string,
): DayResult | null {
  return progress.games[gameId]?.[dateKey] ?? null;
}

/**
 * Zwraca nowy postęp z dopisanym wynikiem dnia (bez mutowania wejścia).
 * Liczy się pierwszy wynik dnia: jeśli dzień jest już zapisany, zwraca wejście bez zmian.
 */
export function withDayResult(
  progress: Progress,
  gameId: GameId,
  dateKey: string,
  result: DayResult,
): Progress {
  if (getDayResult(progress, gameId, dateKey)) return progress;
  return {
    ...progress,
    games: {
      ...progress.games,
      [gameId]: { ...progress.games[gameId], [dateKey]: result },
    },
  };
}

/** Zwraca nowy postęp bez wyniku danego dnia (bez mutowania wejścia). Brak wpisu → wejście bez zmian. */
export function withoutDayResult(progress: Progress, gameId: GameId, dateKey: string): Progress {
  const days = progress.games[gameId];
  if (!days || !(dateKey in days)) return progress;
  const rest = { ...days };
  delete rest[dateKey];
  const games = { ...progress.games };
  if (Object.keys(rest).length > 0) games[gameId] = rest;
  else delete games[gameId];
  return { ...progress, games };
}

/** Klucze dni z ukończoną grą; bez `gameId` — dni, w których ukończono którąkolwiek grę. */
export function playedDateKeys(progress: Progress, gameId?: GameId): Set<string> {
  const ids = gameId ? [gameId] : GAME_IDS;
  const keys = new Set<string>();
  for (const id of ids) {
    for (const key of Object.keys(progress.games[id] ?? {})) keys.add(key);
  }
  return keys;
}

/**
 * Bieżąca seria kolejnych dni z grą. Seria trwa, jeśli gracz zagrał dziś
 * albo wczoraj (dziś jeszcze ma czas); przerwa dłuższa niż 1 dzień ją zeruje.
 */
export function computeStreak(dateKeys: ReadonlySet<string>, todayKey: string): number {
  let day = dateKeys.has(todayKey) ? todayKey : shiftDateKey(todayKey, -1);
  let streak = 0;
  while (dateKeys.has(day)) {
    streak++;
    day = shiftDateKey(day, -1);
  }
  return streak;
}

export function computeGameStats(progress: Progress, gameId: GameId): GameStats {
  const scores = Object.values(progress.games[gameId] ?? {}).map((r) => r.score);
  if (scores.length === 0) return { played: 0, averageScore: null, bestScore: null };
  const sum = scores.reduce((a, b) => a + b, 0);
  return {
    played: scores.length,
    averageScore: Math.round(sum / scores.length),
    bestScore: Math.max(...scores),
  };
}

/** Dla każdego klucza dnia (np. pasek 7 dni): czy ukończono grę (lub którąkolwiek grę). */
export function completedFlags(
  progress: Progress,
  dateKeys: readonly string[],
  gameId?: GameId,
): boolean[] {
  const played = playedDateKeys(progress, gameId);
  return dateKeys.map((key) => played.has(key));
}

// ─── Warstwa przeglądarki ──────────────────────────────────────────────────────

/** localStorage albo `null` (serwer, zablokowane ciasteczka, tryb prywatny). */
function getStorage(): Storage | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

/** Surowy tekst zapisu; `null`, gdy brak danych lub localStorage niedostępny. */
export function readRawProgress(): string | null {
  try {
    return getStorage()?.getItem(STORAGE_KEY) ?? null;
  } catch {
    return null;
  }
}

export function readProgress(): Progress {
  return parseProgress(readRawProgress());
}

/**
 * Zapisuje wynik dnia. Zwraca `true`, jeśli wynik jest w pamięci (także gdy dzień
 * był już zapisany wcześniej), `false`, gdy zapis się nie udał (brak miejsca, tryb prywatny).
 */
export function saveDayResult(gameId: GameId, dateKey: string, result: DayResult): boolean {
  const storage = getStorage();
  if (!storage) return false;

  const current = readProgress();
  const next = withDayResult(current, gameId, dateKey, result);
  if (next === current) return true;

  try {
    storage.setItem(STORAGE_KEY, serializeProgress(next));
  } catch {
    return false;
  }
  window.dispatchEvent(new Event(PROGRESS_EVENT));
  return true;
}

/** Usuwa wynik dnia (narzędzie deweloperskie „Resetuj dzisiejszą grę”). Zwraca `true` po udanym zapisie. */
export function clearDayResult(gameId: GameId, dateKey: string): boolean {
  const storage = getStorage();
  if (!storage) return false;

  const current = readProgress();
  const next = withoutDayResult(current, gameId, dateKey);
  if (next === current) return true;

  try {
    storage.setItem(STORAGE_KEY, serializeProgress(next));
  } catch {
    return false;
  }
  window.dispatchEvent(new Event(PROGRESS_EVENT));
  return true;
}

/** Subskrypcja zmian zapisu (ta karta + inne karty). Zwraca funkcję wypisującą. */
export function subscribeProgress(onChange: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const onStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === STORAGE_KEY) onChange();
  };
  window.addEventListener("storage", onStorage);
  window.addEventListener(PROGRESS_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(PROGRESS_EVENT, onChange);
  };
}
