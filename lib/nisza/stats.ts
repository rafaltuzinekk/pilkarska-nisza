/**
 * Statystyki podsumowania dnia Piłkarskiej Niszy: miejsce wyniku w rozkładzie graczy,
 * przeglądanie odpowiedzi pytania i tekst do schowka. Same czyste funkcje, bez Reacta i przeglądarki.
 */

import { normalizeText } from "../fuzzyMatch";
import type { NiszaRoundResult } from "./game";
import { sceneryForScore } from "./scenery";
import {
  NISZA_MAX_SCORE,
  TIER_IDS,
  type NiszaAnswer,
  type NiszaHistogramBucket,
  type NiszaTier,
} from "./types";

/** Nikt nie wyprzedza „100% graczy”, skoro sam jest jednym z nich. */
const MAX_PERCENTILE = 99;

// ─── Histogram i percentyl ────────────────────────────────────────────────────

/** Indeks kubełka z wynikiem gracza (wynik przycinany do 0–500); -1, gdy brak kubełków. */
export function activeBucketIndex(
  buckets: readonly NiszaHistogramBucket[],
  score: number,
): number {
  const clamped = Math.min(NISZA_MAX_SCORE, Math.max(0, score));
  return buckets.findIndex((b) => clamped >= b.min && clamped <= b.max);
}

/**
 * „Dalej niż X% graczy”: wszyscy z niższych kubełków + połowa kubełka gracza, w pełnych
 * procentach. `null`, gdy nie ma z kim porównać (0 graczy).
 */
export function scorePercentile(
  buckets: readonly NiszaHistogramBucket[],
  score: number,
): number | null {
  const active = activeBucketIndex(buckets, score);
  const total = buckets.reduce((sum, b) => sum + b.players, 0);
  if (active === -1 || total === 0) return null;
  const below = buckets.slice(0, active).reduce((sum, b) => sum + b.players, 0);
  const percent = Math.round((100 * (below + buckets[active].players / 2)) / total);
  return Math.min(MAX_PERCENTILE, percent);
}

// ─── Przeglądarka odpowiedzi i najrzadszy wybór ───────────────────────────────

export interface TierCount {
  tier: NiszaTier;
  count: number;
}

/** Liczba odpowiedzi w progach, od Złotej Piłki w dół; puste progi są pomijane. */
export function tierCounts(answers: readonly NiszaAnswer[]): TierCount[] {
  return [...TIER_IDS]
    .reverse()
    .map((tier) => ({ tier, count: answers.filter((a) => a.tier === tier).length }))
    .filter((entry) => entry.count > 0);
}

export interface AnswerFilter {
  /** `null` — wszystkie progi. */
  tier: NiszaTier | null;
  /** Fragment nazwy lub aliasu; wielkość liter i polskie znaki nie mają znaczenia. */
  query: string;
}

/** Odpowiedzi pasujące do filtra, od najcenniejszej; w obrębie progu od najrzadszej. */
export function filterAnswers(
  answers: readonly NiszaAnswer[],
  { tier, query }: AnswerFilter,
): NiszaAnswer[] {
  const needle = normalizeText(query);
  return answers
    .filter((a) => tier === null || a.tier === tier)
    .filter((a) =>
      [a.canonicalName, ...a.aliases].some((name) => normalizeText(name).includes(needle)),
    )
    .sort(
      (a, b) =>
        b.points - a.points ||
        a.priorPercent - b.priorPercent ||
        a.canonicalName.localeCompare(b.canonicalName, "pl"),
    );
}

/**
 * Najcenniejsza odpowiedź gracza: najwięcej punktów, przy remisie podana przez najmniej
 * graczy, a potem wcześniejsza. `null`, gdy żadna runda nie przyniosła punktów.
 */
export function rarestPick(rounds: readonly NiszaRoundResult[]): NiszaRoundResult | null {
  const percent = (round: NiszaRoundResult) => round.priorPercent ?? 100;
  return rounds
    .filter((round) => round.answerName !== null && round.points > 0)
    .reduce<NiszaRoundResult | null>((best, round) => {
      if (!best || round.points > best.points) return round;
      return round.points === best.points && percent(round) < percent(best) ? round : best;
    }, null);
}

const percentFormat = new Intl.NumberFormat("pl-PL", { maximumFractionDigits: 1 });

/** Odsetek graczy po polsku, np. 8.25 → „8,3%”. */
export function formatPlayerPercent(value: number): string {
  return `${percentFormat.format(value)}%`;
}

// ─── Tekst do schowka ─────────────────────────────────────────────────────────

const NO_POINTS_EMOJI = "⬛";
/** Kolory zgodne z TIER_STYLES w components/nisza/tier-styles.ts. */
const TIER_EMOJI: Record<NiszaTier, string> = {
  TRYBUNA: "⚪",
  LAWKA: "🟢",
  WYJSCIOWA_11: "🔵",
  KAPITAN: "🟠",
  ZLOTA_PILKA: "🟡",
};

/**
 * Krótki wynik do wklejenia w social media — bez treści pytań i odpowiedzi, żeby nie psuć
 * gry innym. Linie z rundami i percentylem znikają, gdy tych danych nie ma (`null`).
 */
export function formatShareText(
  editionNumber: number,
  score: number,
  rounds: readonly Pick<NiszaRoundResult, "tier">[] | null,
  percentile: number | null,
): string {
  const lines = [
    `Piłkarska Nisza #${editionNumber}`,
    `Wynik: ${score} / ${NISZA_MAX_SCORE} pkt (${sceneryForScore(score).name})`,
  ];
  if (rounds && rounds.length > 0) {
    lines.push(rounds.map((r) => (r.tier ? TIER_EMOJI[r.tier] : NO_POINTS_EMOJI)).join(""));
  }
  if (percentile !== null) lines.push(`Dalej niż ${percentile}% graczy`);
  return lines.join("\n");
}
