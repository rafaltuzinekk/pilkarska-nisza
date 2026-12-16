import { describe, expect, it } from "vitest";
import { getNiszaEdition } from "./edition";
import type { NiszaRoundResult } from "./game";
import {
  applyLiveStats,
  buildHistogramBuckets,
  PRIOR_WEIGHT,
  smoothAnswerPercents,
  verifySubmission,
  withLivePercents,
  type SubmittedRound,
} from "./live-stats";
import { activeBucketIndex, scorePercentile } from "./stats";

const edition = getNiszaEdition();
const { questions } = edition;

describe("smoothAnswerPercents", () => {
  const pair = (picksA: number, picksB: number) =>
    smoothAnswerPercents([
      { id: "a", priorPercent: 30, picksCount: picksA },
      { id: "b", priorPercent: 5, picksCount: picksB },
    ]);

  it("bez głosów zwraca wartości startowe", () => {
    expect(pair(0, 0).a).toBeCloseTo(30);
    expect(pair(0, 0).b).toBeCloseTo(5);
  });

  it("jeden głos nie daje skoku do 0% / 100%", () => {
    // (0,05 × 20 + 1) / 21 oraz (0,30 × 20) / 21
    expect(pair(0, 1).b).toBeCloseTo(9.524, 3);
    expect(pair(0, 1).a).toBeCloseTo(28.571, 3);
  });

  it(`po ${PRIOR_WEIGHT} głosach wynik jest w połowie drogi, po setkach decydują gracze`, () => {
    expect(pair(0, PRIOR_WEIGHT).b).toBeCloseTo((5 + 100) / 2);
    expect(pair(200, 800).b).toBeGreaterThan(78);
    expect(pair(200, 800).b).toBeLessThan(80);
  });

  it("pusta pula", () => {
    expect(smoothAnswerPercents([])).toEqual({});
  });
});

describe("buildHistogramBuckets", () => {
  it("ma te same granice co histogram w paczce JSON", () => {
    const bounds = (list: { min: number; max: number }[]) => list.map((b) => [b.min, b.max]);
    expect(bounds(buildHistogramBuckets([]))).toEqual(bounds(edition.histogramBuckets));
  });

  it("każdy możliwy wynik trafia do kubełka, który wskazuje activeBucketIndex", () => {
    for (let score = 0; score <= 500; score++) {
      const buckets = buildHistogramBuckets([score]);
      expect(buckets.findIndex((b) => b.players === 1)).toBe(activeBucketIndex(buckets, score));
    }
  });

  it("zlicza graczy i działa ze scorePercentile", () => {
    const buckets = buildHistogramBuckets([0, 24, 25, 475, 500]);
    expect(buckets.map((b) => b.players).filter((n) => n > 0)).toEqual([2, 1, 2]);
    expect(scorePercentile(buckets, 500)).toBe(80);
    expect(scorePercentile(buildHistogramBuckets([]), 500)).toBeNull();
  });
});

describe("verifySubmission", () => {
  const golden = (i: number) => questions[i].answers.find((a) => a.isGolden)!.id;
  const allGolden: SubmittedRound[] = questions.map((q, i) => ({
    questionId: q.id,
    answerId: golden(i),
  }));

  it("sam liczy punkty, także dla rund w innej kolejności", () => {
    const result = verifySubmission(questions, [...allGolden].reverse());
    expect(result).toMatchObject({ ok: true, totalScore: 500 });
    if (result.ok) {
      expect(result.rounds.map((r) => r.orderIndex)).toEqual([1, 2, 3, 4, 5]);
      expect(result.answerIds).toEqual(allGolden.map((r) => r.answerId));
    }
  });

  it("ignoruje punkty dopisane w przeglądarce", () => {
    const cheated = questions.map((q) => ({ questionId: q.id, answerId: null, points: 100 }));
    expect(verifySubmission(questions, cheated)).toMatchObject({
      ok: true,
      totalScore: 0,
      answerIds: [],
    });
  });

  it("odrzuca odpowiedź z innego pytania, powtórzone i obce pytanie oraz złą liczbę rund", () => {
    const withFirst = (round: SubmittedRound) => [round, ...allGolden.slice(1)];
    const bad = [
      withFirst({ questionId: questions[0].id, answerId: golden(1) }),
      withFirst(allGolden[1]),
      withFirst({ questionId: "obce", answerId: null }),
      allGolden.slice(1),
      [...allGolden, allGolden[0]],
    ];
    for (const rounds of bad) expect(verifySubmission(questions, rounds).ok).toBe(false);
  });
});

describe("applyLiveStats / withLivePercents", () => {
  const answer = questions[0].answers[0];
  const updated = applyLiveStats(edition, {
    histogramBuckets: buildHistogramBuckets([100]),
    answerPercents: { [answer.id]: 77 },
  });

  it("podmienia histogram i znane procenty, resztę zostawia", () => {
    expect(updated.histogramBuckets[4].players).toBe(1);
    expect(updated.questions[0].answers[0]).toEqual({ ...answer, priorPercent: 77 });
    expect(updated.questions[1]).toEqual(questions[1]);
    expect(edition.questions[0].answers[0].priorPercent).not.toBe(77);
  });

  it("rundy dostają bieżący procent; brak odpowiedzi i nieznane pytanie bez zmian", () => {
    const round: NiszaRoundResult = {
      questionId: questions[0].id,
      orderIndex: 1,
      answerId: answer.id,
      answerName: answer.canonicalName,
      tier: answer.tier,
      points: answer.points,
      priorPercent: 1,
      endReason: "answered",
    };
    const missed = { ...round, answerId: null, priorPercent: null };
    const foreign = { ...round, questionId: "stare-id" };
    expect(withLivePercents([round, missed, foreign], updated)).toEqual([
      { ...round, priorPercent: 77 },
      missed,
      foreign,
    ]);
  });
});
