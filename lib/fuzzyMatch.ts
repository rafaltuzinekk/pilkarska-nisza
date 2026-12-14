/**
 * Silnik dopasowania odpowiedzi w Piłkarskiej Niszy.
 *
 * matchAnswer zwraca jeden z 3 stanów, które napędzają mechanikę „1. / 2. Enter”:
 * - "exact": wpis to nazwa kanoniczna (po normalizacji), zatwierdzamy od razu;
 * - "suggest": wpis pasuje do aliasu albo ma drobną literówkę. UI podmienia tekst
 *   na nazwę kanoniczną i czeka na drugi Enter;
 * - "none": odpowiedź spoza puli (komunikat + potrząśnięcie, gracz pisze dalej).
 */

import type { NiszaAnswer } from "./nisza/types";

/** Znaki, których rozkład NFD nie rozbija na literę + znak diakrytyczny. */
const SPECIAL_CHARS: Record<string, string> = {
  ł: "l",
  ø: "o",
  ß: "ss",
  æ: "ae",
  œ: "oe",
  đ: "d",
  ð: "d",
  þ: "th",
  ı: "i",
};

/**
 * Sprowadza tekst do postaci porównywalnej: małe litery, bez ogonków i znaków obcych
 * (ą→a, ł→l, ü→u, š→s…), bez interpunkcji i nadmiarowych spacji.
 * Apostrofy i kropki znikają bez śladu („d'Or” → „dor”), reszta interpunkcji staje się spacją
 * („Saint-Germain” → „saint germain”).
 */
export function normalizeText(input: string): string {
  return input
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[łøßæœđðþı]/g, (ch) => SPECIAL_CHARS[ch] ?? ch)
    .replace(/['’‘`´.]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/**
 * Odległość edycyjna Levenshteina z transpozycją sąsiednich znaków (wariant OSA):
 * zamiana dwóch sąsiednich liter („Lewnadowski”) liczy się jako 1 błąd, a nie 2.
 */
export function editDistance(a: string, b: string): number {
  if (a === b) return 0;
  if (a.length === 0) return b.length;
  if (b.length === 0) return a.length;

  // Trzy wiersze macierzy DP: i-2, i-1, i.
  let prevPrev = new Array<number>(b.length + 1).fill(0);
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  let curr = new Array<number>(b.length + 1).fill(0);

  for (let i = 1; i <= a.length; i++) {
    curr[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let best = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        best = Math.min(best, prevPrev[j - 2] + 1);
      }
      curr[j] = best;
    }
    [prevPrev, prev, curr] = [prev, curr, prevPrev];
  }
  return prev[b.length];
}

/**
 * Ile literówek tolerujemy dla wzorca (nazwy lub aliasu) o danej długości po normalizacji.
 * Krótkie wzorce (≤ 4 znaki: „MU”, „PSG”, „Ruch”) muszą być wpisane dokładnie,
 * inaczej „PSV” zamieniałoby się w „PSG”.
 */
export function maxTypos(patternLength: number): number {
  if (patternLength <= 4) return 0;
  if (patternLength <= 8) return 1;
  return 2;
}

export type MatchResult =
  | { status: "exact"; answer: NiszaAnswer }
  | { status: "suggest"; answer: NiszaAnswer }
  | { status: "none" };

interface Candidate {
  answer: NiszaAnswer;
  distance: number;
  /** Trafienie w nazwę kanoniczną wygrywa remis z trafieniem w alias. */
  viaCanonical: boolean;
}

/** Porządek kandydatów: odległość → nazwa kanoniczna przed aliasem → popularność → id. */
function isBetter(a: Candidate, b: Candidate): boolean {
  if (a.distance !== b.distance) return a.distance < b.distance;
  if (a.viaCanonical !== b.viaCanonical) return a.viaCanonical;
  if (a.answer.priorPercent !== b.answer.priorPercent) {
    return a.answer.priorPercent > b.answer.priorPercent;
  }
  return a.answer.id < b.answer.id;
}

/** Najlepsze dopasowanie wpisu do jednej odpowiedzi (nazwa + aliasy) albo null. */
function bestForAnswer(input: string, answer: NiszaAnswer): Candidate | null {
  let best: Candidate | null = null;
  const patterns: Array<[string, boolean]> = [
    [answer.canonicalName, true],
    ...answer.aliases.map((alias): [string, boolean] => [alias, false]),
  ];

  for (const [raw, viaCanonical] of patterns) {
    const pattern = normalizeText(raw);
    if (!pattern) continue;
    const limit = maxTypos(pattern.length);
    // Różnica długości to dolne ograniczenie odległości, więc możemy pominąć liczenie.
    if (Math.abs(pattern.length - input.length) > limit) continue;
    const distance = editDistance(input, pattern);
    if (distance > limit) continue;
    const candidate: Candidate = { answer, distance, viaCanonical };
    if (!best || isBetter(candidate, best)) best = candidate;
  }
  return best;
}

/** Dopasowuje surowy wpis gracza do puli poprawnych odpowiedzi pytania. */
export function matchAnswer(rawInput: string, answers: readonly NiszaAnswer[]): MatchResult {
  const input = normalizeText(rawInput);
  if (!input) return { status: "none" };

  let best: Candidate | null = null;
  for (const answer of answers) {
    const candidate = bestForAnswer(input, answer);
    if (candidate && (!best || isBetter(candidate, best))) best = candidate;
  }

  if (!best) return { status: "none" };
  if (best.distance === 0 && best.viaCanonical) return { status: "exact", answer: best.answer };
  return { status: "suggest", answer: best.answer };
}
