/** Ocena strzału w trybie W Okienko. Same czyste funkcje. */

import { OKIENKO_MAX_POINTS, type OkienkoZone } from "./types";

/** Jednostka pytań o rok. */
export const YEAR_UNIT = "rok";
/** Pomyłka o tyle lat (i więcej) daje 0 pkt, tak jak pomyłka 10× przy zwykłych liczbach. */
export const YEAR_SPAN = 50;

export type GuessDirection = "low" | "exact" | "high";

export interface GuessScore {
  /** `guess − correctValue`, ze znakiem. */
  difference: number;
  /** `guess / correctValue`; `null` dla lat, bo „1,02× za późno” nic nie mówi. */
  ratio: number | null;
  /** `exact` tylko przy trafieniu co do jedności. */
  direction: GuessDirection;
  /** Wielkość pomyłki: 0 = trafienie, 1 = granica zera punktów, `Infinity` dla strzału 0. */
  distance: number;
  points: number;
  zone: OkienkoZone;
}

export function isYearUnit(unitLabel: string | null): boolean {
  return unitLabel === YEAR_UNIT;
}

/** Wyrównuje błędy zaokrągleń, żeby pomyłki 2× w górę i w dół były dokładnie równe. */
const roundDistance = (value: number) => Math.round(value * 1e9) / 1e9;

/**
 * Wielkość pomyłki. Dla zwykłych liczb liczy się krotność, a nie różnica, więc 7 zamiast 14
 * i 29 000 zamiast 58 000 to ten sam błąd. Lata mają skalę liniową: logarytmicznie
 * 1900 i 1970 prawie się nie różnią.
 */
export function guessDistance(
  guess: number,
  correctValue: number,
  unitLabel: string | null,
): number {
  return roundDistance(
    isYearUnit(unitLabel)
      ? Math.abs(guess - correctValue) / YEAR_SPAN
      : Math.abs(Math.log10(guess / correctValue)),
  );
}

/** Największa pomyłka dopuszczalna w strefie; „W samo okienko” sprawdzamy osobno. */
const ZONE_LIMITS: readonly { zone: OkienkoZone; maxDistance: number }[] = [
  { zone: "SLUPEK", maxDistance: roundDistance(Math.log10(1.1)) },
  { zone: "SWIATLO_BRAMKI", maxDistance: roundDistance(Math.log10(1.5)) },
  { zone: "OBOK_SLUPKA", maxDistance: roundDistance(Math.log10(3)) },
];

export function scoreGuess(
  guess: number,
  correctValue: number,
  unitLabel: string | null,
): GuessScore {
  const isYear = isYearUnit(unitLabel);
  const difference = guess - correctValue;
  const distance = guessDistance(guess, correctValue, unitLabel);

  // Pomyłka do 1%: przy małych liczbach znaczy to „dokładnie”, przy dużych daje realną szansę.
  const isTopCorner = isYear ? difference === 0 : Math.abs(difference) * 100 <= correctValue;

  return {
    difference,
    ratio: isYear ? null : guess / correctValue,
    direction: difference === 0 ? "exact" : difference < 0 ? "low" : "high",
    distance,
    points: isTopCorner
      ? OKIENKO_MAX_POINTS
      : Math.round(OKIENKO_MAX_POINTS * Math.max(0, 1 - distance) ** 2),
    zone: isTopCorner
      ? "OKIENKO"
      : (ZONE_LIMITS.find((limit) => distance <= limit.maxDistance)?.zone ?? "TRYBUNY"),
  };
}
