/**
 * Model danych Piłkarskiej Niszy (tryb flagowy).
 *
 * Gracz ma 25 s na pytanie i wpisuje dowolną poprawną odpowiedź z puli.
 * Im rzadziej gracze podają daną odpowiedź, tym wyższy próg i więcej punktów.
 * W każdym pytaniu jest dokładnie jedna najrzadsza odpowiedź: „Złota Piłka” (100 pkt).
 */

/** Progi w kolejności rosnącej: indeks w tablicy = pozycja w hierarchii. */
export const TIER_IDS = ["TRYBUNA", "LAWKA", "WYJSCIOWA_11", "KAPITAN", "ZLOTA_PILKA"] as const;
export type NiszaTier = (typeof TIER_IDS)[number];

export interface NiszaTierInfo {
  points: number;
  label: string;
  /** 0 = najniższy próg, 4 = Złota Piłka. */
  rank: number;
}

export const NISZA_TIERS: Record<NiszaTier, NiszaTierInfo> = {
  TRYBUNA: { points: 10, label: "Trybuna", rank: 0 },
  LAWKA: { points: 30, label: "Ławka", rank: 1 },
  WYJSCIOWA_11: { points: 55, label: "Wyjściowa 11", rank: 2 },
  KAPITAN: { points: 85, label: "Kapitan", rank: 3 },
  ZLOTA_PILKA: { points: 100, label: "Złota Piłka", rank: 4 },
};

export const NISZA_QUESTION_COUNT = 5;
export const NISZA_SECONDS_PER_QUESTION = 25;
/** Czas na przeczytanie pytania, zanim ruszy zegar odpowiedzi (pole jest wtedy zablokowane). */
export const NISZA_READ_SECONDS = 3;
export const NISZA_MAX_SCORE = NISZA_QUESTION_COUNT * NISZA_TIERS.ZLOTA_PILKA.points; // 500

export function isNiszaTier(value: unknown): value is NiszaTier {
  return typeof value === "string" && (TIER_IDS as readonly string[]).includes(value);
}

/** Jedna poprawna odpowiedź z puli pytania. */
export interface NiszaAnswer {
  /** Unikalne w obrębie pytania: UUID z bazy, w pliku JSON np. "q1-steaua". */
  id: string;
  /** Nazwa pokazywana graczowi i wstawiana do inputa przy sugestii. */
  canonicalName: string;
  /** Skróty, nazwy obcojęzyczne, przydomki i samo nazwisko, np. "MU", "Lewy". */
  aliases: string[];
  tier: NiszaTier;
  /** Zawsze równe NISZA_TIERS[tier].points (pilnuje tego walidator). */
  points: number;
  /** true tylko dla tier === "ZLOTA_PILKA", dokładnie raz w pytaniu. */
  isGolden: boolean;
  /**
   * Odsetek graczy podających tę odpowiedź. W pliku JSON i w bazie to wartość startowa,
   * a API zwraca ją już połączoną z prawdziwymi wyborami (patrz live-stats.ts).
   */
  priorPercent: number;
  /** Jednozdaniowa ciekawostka pokazywana po grze na liście odpowiedzi. */
  note?: string;
}

export type NiszaOrderIndex = 1 | 2 | 3 | 4 | 5;

export interface NiszaQuestion {
  id: string;
  orderIndex: NiszaOrderIndex;
  /** Treść pytania pokazywana graczowi. */
  prompt: string;
  /** Krótka kategoria nad pytaniem, np. "Kluby", "Piłkarze". */
  hintCategory: string;
  answers: NiszaAnswer[];
}

/** Kubełek histogramu sumy punktów, przedział domknięty [min, max]. */
export interface NiszaHistogramBucket {
  min: number;
  max: number;
  players: number;
}

/** Dzienna edycja: 5 pytań na jeden dzień (klucz dnia jak w lib/time.ts). */
export interface NiszaEdition {
  editionNumber: number;
  /** "RRRR-MM-DD" w czasie polskim. */
  dateKey: string;
  questions: NiszaQuestion[];
  /** Rozkład wyników graczy, pokrywa 0–500. Z API: prawdziwe wyniki; w pliku JSON: dane przykładowe. */
  histogramBuckets: NiszaHistogramBucket[];
}
