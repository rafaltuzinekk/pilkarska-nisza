/**
 * Model danych trybu W Okienko: 5 pytań liczbowych dziennie, bez limitu czasu.
 * Gracz oddaje jeden strzał na pytanie i od razu poznaje wynik.
 */

export const OKIENKO_QUESTION_COUNT = 5;
export const OKIENKO_MAX_POINTS = 100;
export const OKIENKO_MAX_SCORE = OKIENKO_QUESTION_COUNT * OKIENKO_MAX_POINTS; // 500

/** Największy przyjmowany strzał. Chroni przed wpisami typu „999999999999999”. */
export const OKIENKO_MAX_GUESS = 1_000_000_000_000;

/** Strefy trafienia od najlepszej do najgorszej. Progi są w scoring.ts. */
export const ZONE_IDS = ["OKIENKO", "SLUPEK", "SWIATLO_BRAMKI", "OBOK_SLUPKA", "TRYBUNY"] as const;
export type OkienkoZone = (typeof ZONE_IDS)[number];

export const ZONE_LABELS: Record<OkienkoZone, string> = {
  OKIENKO: "W samo okienko",
  SLUPEK: "Słupek / Poprzeczka",
  SWIATLO_BRAMKI: "W światło bramki",
  OBOK_SLUPKA: "Obok słupka",
  TRYBUNY: "W trybuny",
};

export type OkienkoOrderIndex = 1 | 2 | 3 | 4 | 5;

/** Pytanie w postaci, którą wolno pokazać przed strzałem: bez poprawnej wartości i ciekawostki. */
export interface OkienkoPublicQuestion {
  id: string;
  orderIndex: OkienkoOrderIndex;
  prompt: string;
  /** Np. „gole”, „sekundy”. „rok” włącza osobną skalę punktów (patrz scoring.ts). */
  unitLabel: string | null;
}

/** Pełne pytanie, tylko po stronie serwera. */
export interface OkienkoQuestion extends OkienkoPublicQuestion {
  /** Dodatnia liczba całkowita. */
  correctValue: number;
  /** Ciekawostka pokazywana po strzale. */
  note: string | null;
}

/** Wpis w okienko_guesses.guesses_json. */
export interface StoredGuess {
  questionId: string;
  orderIndex: number;
  guess: number;
  points: number;
}

/** Wiersz okienko_guesses: gra jednego gracza, ukończona lub w toku. */
export interface StoredGame {
  totalScore: number;
  guesses: StoredGuess[];
}
