/**
 * Żywe statystyki Niszy: wygładzone procenty odpowiedzi, histogram wyników i weryfikacja
 * przysłanej gry. Same czyste funkcje, bez bazy i bez Reacta.
 */

import type { NiszaRoundResult } from "./game";
import {
  NISZA_MAX_SCORE,
  type NiszaEdition,
  type NiszaHistogramBucket,
  type NiszaQuestion,
} from "./types";

// ─── Procenty odpowiedzi ──────────────────────────────────────────────────────

/** Ile „wirtualnych głosów” ma wartość startowa. Im więcej, tym wolniej ustępuje prawdziwym. */
export const PRIOR_WEIGHT = 20;

export interface AnswerPicks {
  id: string;
  /** Startowy odsetek graczy (0–100) wpisany przy układaniu pytania. */
  priorPercent: number;
  /** Ilu graczy naprawdę podało tę odpowiedź. */
  picksCount: number;
}

/** Id odpowiedzi → odsetek graczy (0–100). */
export type AnswerPercents = Record<string, number>;

/**
 * Wygładzanie bayesowskie odpowiedzi JEDNEGO pytania. Bez głosów zwraca wartości startowe,
 * przy kilku graczach procenty nie skaczą do 0% / 100%, a przy setkach decydują prawdziwe wybory.
 */
export function smoothAnswerPercents(answers: readonly AnswerPicks[]): AnswerPercents {
  const totalPicks = answers.reduce((sum, a) => sum + a.picksCount, 0);
  return Object.fromEntries(
    answers.map((a) => [
      a.id,
      (((a.priorPercent / 100) * PRIOR_WEIGHT + a.picksCount) / (PRIOR_WEIGHT + totalPicks)) * 100,
    ]),
  );
}

// ─── Histogram ────────────────────────────────────────────────────────────────

export const HISTOGRAM_BUCKET_COUNT = 20;
const BUCKET_SIZE = NISZA_MAX_SCORE / HISTOGRAM_BUCKET_COUNT; // 25 pkt

/** 20 kubełków po 25 pkt; ostatni (475–500) obejmuje też komplet punktów. */
export function buildHistogramBuckets(scores: readonly number[]): NiszaHistogramBucket[] {
  const last = HISTOGRAM_BUCKET_COUNT - 1;
  const buckets = Array.from({ length: HISTOGRAM_BUCKET_COUNT }, (_, i) => ({
    min: i * BUCKET_SIZE,
    max: i === last ? NISZA_MAX_SCORE : (i + 1) * BUCKET_SIZE - 1,
    players: 0,
  }));
  for (const score of scores) {
    const index = Math.floor(score / BUCKET_SIZE);
    buckets[Math.min(last, Math.max(0, index))].players++;
  }
  return buckets;
}

// ─── Weryfikacja przysłanej gry ───────────────────────────────────────────────

/** Tyle serwer przyjmuje od przeglądarki: samą odpowiedź, bez punktów. */
export interface SubmittedRound {
  questionId: string;
  /** `null`, gdy gracz nie zdążył odpowiedzieć. */
  answerId: string | null;
}

/** Runda po weryfikacji, zapisywana w nisza_submissions.answers_json. */
export interface VerifiedRound extends SubmittedRound {
  orderIndex: number;
  points: number;
}

export type VerifyResult =
  | { ok: true; totalScore: number; answerIds: string[]; rounds: VerifiedRound[] }
  | { ok: false; error: string };

/**
 * Sprawdza, że gra zawiera każde pytanie edycji dokładnie raz, a każda odpowiedź należy
 * do swojego pytania. Punkty liczy od zera na podstawie `questions` (dane z bazy).
 */
export function verifySubmission(
  questions: readonly NiszaQuestion[],
  submitted: readonly SubmittedRound[],
): VerifyResult {
  if (submitted.length !== questions.length) {
    return { ok: false, error: `Liczba rund: ${submitted.length} zamiast ${questions.length}` };
  }

  const rounds: VerifiedRound[] = [];
  for (const question of questions) {
    // Równa liczba rund i pytań + runda dla każdego pytania = brak powtórzeń i obcych pytań.
    const round = submitted.find((r) => r.questionId === question.id);
    if (!round) return { ok: false, error: `Brak rundy dla pytania ${question.orderIndex}` };

    const answer = question.answers.find((a) => a.id === round.answerId);
    if (round.answerId !== null && !answer) {
      return { ok: false, error: `Odpowiedź spoza puli pytania ${question.orderIndex}` };
    }
    rounds.push({
      orderIndex: question.orderIndex,
      questionId: question.id,
      answerId: round.answerId,
      points: answer?.points ?? 0,
    });
  }

  return {
    ok: true,
    totalScore: rounds.reduce((sum, r) => sum + r.points, 0),
    answerIds: rounds.flatMap((r) => (r.answerId === null ? [] : [r.answerId])),
    rounds,
  };
}

// ─── Odświeżanie danych po stronie gracza ─────────────────────────────────────

/** Edycja z nowym histogramem i procentami; treść pytań, progi i punkty bez zmian. */
export function applyLiveStats(
  edition: NiszaEdition,
  stats: { histogramBuckets: NiszaHistogramBucket[]; answerPercents: AnswerPercents },
): NiszaEdition {
  return {
    ...edition,
    histogramBuckets: stats.histogramBuckets,
    questions: edition.questions.map((q) => ({
      ...q,
      answers: q.answers.map((a) => ({
        ...a,
        priorPercent: stats.answerPercents[a.id] ?? a.priorPercent,
      })),
    })),
  };
}

/**
 * Rundy z procentami z bieżącej edycji zamiast tych z chwili gry, żeby podsumowanie rundy
 * zgadzało się z listą odpowiedzi. Nieznane pytanie lub odpowiedź → runda bez zmian.
 */
export function withLivePercents(
  rounds: readonly NiszaRoundResult[],
  edition: NiszaEdition,
): NiszaRoundResult[] {
  return rounds.map((round) => {
    const answer = edition.questions
      .find((q) => q.id === round.questionId)
      ?.answers.find((a) => a.id === round.answerId);
    return answer ? { ...round, priorPercent: answer.priorPercent } : round;
  });
}
