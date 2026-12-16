/** Żywe statystyki W Okienko z wierszy okienko_guesses. Same czyste funkcje, bez bazy. */

import { guessDistance, isYearUnit, YEAR_SPAN } from "./scoring";
import { OKIENKO_QUESTION_COUNT, type OkienkoQuestion, type StoredGame } from "./types";

/** Nikt nie jest lepszy niż „100% graczy”, skoro sam jest jednym z nich. */
const MAX_PERCENTILE = 99;
/** Nieparzyście, żeby poprawna wartość leżała w środku środkowego przedziału. */
export const DISTRIBUTION_BUCKET_COUNT = 21;

/** Przedział wykresu [from, to). Skrajne przedziały obejmują też strzały spoza wykresu. */
export interface DistributionBucket {
  from: number;
  to: number;
  players: number;
}

export interface QuestionStats {
  /** Ilu graczy odpowiedziało na to pytanie. */
  players: number;
  median: number | null;
  /** Bez strzałów chybionych co najmniej 10× (dla lat o 50), które zniekształcałyby średnią. */
  average: number | null;
  /** „Celniej niż X% graczy”; `null` przy mniej niż 2 graczach. */
  percentile: number | null;
  distribution: DistributionBucket[];
  /** Przedział ze strzałem gracza. */
  playerBucketIndex: number;
}

export interface EditionStats {
  /** Ilu graczy ukończyło edycję (5/5). */
  players: number;
  /** „Lepiej niż X% graczy” według sumy punktów; `null` przy mniej niż 2 ukończonych grach. */
  percentile: number | null;
}

/**
 * Odsetek pozostałych graczy z gorszym wynikiem; remis liczy się za pół.
 * `scores` zawiera też wynik gracza, a większa wartość jest lepsza.
 */
export function percentileAmongOthers(scores: readonly number[], own: number): number | null {
  const others = scores.length - 1;
  if (others < 1) return null;
  const worse = scores.filter((s) => s < own).length;
  const ties = Math.max(0, scores.filter((s) => s === own).length - 1);
  return Math.min(MAX_PERCENTILE, Math.round((100 * (worse + ties / 2)) / others));
}

function median(values: readonly number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

function average(values: readonly number[]): number | null {
  if (values.length === 0) return null;
  return values.reduce((sum, v) => sum + v, 0) / values.length;
}

type ScaledQuestion = Pick<OkienkoQuestion, "correctValue" | "unitLabel">;

/** Miejsce strzału na osi wykresu: od −1 (10× za mało) przez 0 (trafienie) do 1 (10× za dużo). */
export function axisPosition(guess: number, { correctValue, unitLabel }: ScaledQuestion): number {
  const size = guessDistance(guess, correctValue, unitLabel);
  return Math.max(-1, Math.min(1, guess < correctValue ? -size : size));
}

function bucketIndex(guess: number, question: ScaledQuestion): number {
  const position = axisPosition(guess, question);
  const index = Math.floor(((position + 1) / 2) * DISTRIBUTION_BUCKET_COUNT);
  return Math.min(DISTRIBUTION_BUCKET_COUNT - 1, index);
}

function buildDistribution(
  guesses: readonly number[],
  question: ScaledQuestion,
): DistributionBucket[] {
  const { correctValue, unitLabel } = question;
  const edge = (i: number) => {
    const position = (2 * i) / DISTRIBUTION_BUCKET_COUNT - 1;
    return isYearUnit(unitLabel)
      ? correctValue + position * YEAR_SPAN
      : correctValue * 10 ** position;
  };
  const buckets = Array.from({ length: DISTRIBUTION_BUCKET_COUNT }, (_, i) => ({
    from: edge(i),
    to: edge(i + 1),
    players: 0,
  }));
  for (const guess of guesses) buckets[bucketIndex(guess, question)].players++;
  return buckets;
}

/** Statystyki jednego pytania ze wszystkich gier, które je zawierają, także nieukończonych. */
export function questionStats(
  question: OkienkoQuestion,
  games: readonly StoredGame[],
  playerGuess: number,
): QuestionStats {
  const distanceOf = (guess: number) =>
    guessDistance(guess, question.correctValue, question.unitLabel);
  const guesses = games.flatMap((game) =>
    game.guesses.filter((g) => g.questionId === question.id).map((g) => g.guess),
  );
  return {
    players: guesses.length,
    median: median(guesses),
    average: average(guesses.filter((g) => distanceOf(g) < 1)),
    // Mniejsza pomyłka jest lepsza, stąd minus.
    percentile: percentileAmongOthers(
      guesses.map((g) => -distanceOf(g)),
      -distanceOf(playerGuess),
    ),
    distribution: buildDistribution(guesses, question),
    playerBucketIndex: bucketIndex(playerGuess, question),
  };
}

export function isCompleted(game: StoredGame): boolean {
  return game.guesses.length === OKIENKO_QUESTION_COUNT;
}

/** Miejsce sumy punktów wśród ukończonych gier. `null`, dopóki gracz sam nie skończył. */
export function editionStats(game: StoredGame, games: readonly StoredGame[]): EditionStats | null {
  if (!isCompleted(game)) return null;
  const scores = games.filter(isCompleted).map((g) => g.totalScore);
  return { players: scores.length, percentile: percentileAmongOthers(scores, game.totalScore) };
}
