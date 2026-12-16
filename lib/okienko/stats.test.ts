import { describe, expect, it } from "vitest";
import {
  DISTRIBUTION_BUCKET_COUNT,
  editionStats,
  percentileAmongOthers,
  questionStats,
} from "./stats";
import type { OkienkoQuestion, StoredGame } from "./types";

const question: OkienkoQuestion = {
  id: "q1",
  orderIndex: 1,
  prompt: "?",
  unitLabel: "gole",
  correctValue: 100,
  note: null,
};
const yearQuestion: OkienkoQuestion = { ...question, unitLabel: "rok", correctValue: 1970 };
const MIDDLE = (DISTRIBUTION_BUCKET_COUNT - 1) / 2;

/** Gra z jednym strzałem na pytanie q1. */
const shot = (guess: number, questionId = "q1"): StoredGame => ({
  totalScore: 0,
  guesses: [{ questionId, orderIndex: 1, guess, points: 0 }],
});
/** Gra z `answered` odpowiedziami i podaną sumą punktów. */
const game = (totalScore: number, answered = 5): StoredGame => ({
  totalScore,
  guesses: Array.from({ length: answered }, (_, i) => ({
    questionId: `q${i + 1}`,
    orderIndex: i + 1,
    guess: 1,
    points: 0,
  })),
});

describe("percentileAmongOthers", () => {
  it("ukryty przy mniej niż 2 graczach", () => {
    expect(percentileAmongOthers([], 5)).toBeNull();
    expect(percentileAmongOthers([5], 5)).toBeNull();
  });

  it("porównuje z pozostałymi, remis za pół, najwyżej 99", () => {
    expect(percentileAmongOthers([5, 3], 5)).toBe(99);
    expect(percentileAmongOthers([5, 3], 3)).toBe(0);
    expect(percentileAmongOthers([5, 5], 5)).toBe(50);
    expect(percentileAmongOthers([1, 2, 3, 3, 4], 3)).toBe(63); // (2 + 0,5) / 4
  });
});

describe("questionStats", () => {
  it("liczy strzały z nieukończonych gier, a pomija inne pytania", () => {
    const stats = questionStats(question, [shot(100), shot(50), shot(7, "q2")], 100);
    expect(stats).toMatchObject({ players: 2, median: 75, average: 75, percentile: 99 });
  });

  it("jeden gracz: statystyki są, percentyl ukryty", () => {
    expect(questionStats(question, [shot(80)], 80)).toMatchObject({
      players: 1,
      median: 80,
      average: 80,
      percentile: null,
    });
  });

  it("strzały chybione co najmniej 10× nie psują średniej, ale liczą się w medianie", () => {
    const games = [90, 110, 1_000, 0, 1_000_000_000_000].map((g) => shot(g));
    expect(questionStats(question, games, 90)).toMatchObject({
      players: 5,
      median: 110,
      average: 100,
    });
    expect(questionStats(question, [shot(0)], 0).average).toBeNull();
  });

  it("percentyl porównuje celność, a nie wielkość strzału", () => {
    const games = [50, 200, 120, 0].map((g) => shot(g));
    expect(questionStats(question, games, 120).percentile).toBe(99);
    // 50 i 200 to ta sama pomyłka 2×: remis z jednym, lepiej niż zero.
    expect(questionStats(question, games, 50).percentile).toBe(50);
    expect(questionStats(question, games, 0).percentile).toBe(0);
  });

  it("wykres: ciągłe przedziały od 0,1× do 10×, trafienie w środku, skrajności na brzegach", () => {
    const games = [100, 0, 1, 10, 1_000, 5_000_000].map((g) => shot(g));
    const { distribution, playerBucketIndex } = questionStats(question, games, 100);
    const players = distribution.map((b) => b.players);

    expect(distribution).toHaveLength(DISTRIBUTION_BUCKET_COUNT);
    expect(distribution[0].from).toBeCloseTo(10);
    expect(distribution.at(-1)!.to).toBeCloseTo(1_000);
    distribution.slice(1).forEach((b, i) => expect(b.from).toBe(distribution[i].to));
    expect(playerBucketIndex).toBe(MIDDLE);
    expect([players[0], players[MIDDLE], players.at(-1)]).toEqual([3, 1, 2]);
  });

  it("każdy strzał trafia do przedziału, którego granice go obejmują", () => {
    for (const [q, from, to] of [
      [question, 11, 999],
      [yearQuestion, 1921, 2019],
    ] as const) {
      for (let guess = from; guess <= to; guess++) {
        const { distribution, playerBucketIndex } = questionStats(q, [], guess);
        const bucket = distribution[playerBucketIndex];
        expect(guess).toBeGreaterThanOrEqual(bucket.from - 1e-6);
        expect(guess).toBeLessThanOrEqual(bucket.to + 1e-6);
      }
    }
  });

  it("lata mają wykres liniowy ±50", () => {
    const { distribution, playerBucketIndex } = questionStats(yearQuestion, [shot(1970)], 1970);
    expect(distribution[0].from).toBeCloseTo(1920);
    expect(distribution.at(-1)!.to).toBeCloseTo(2020);
    expect(playerBucketIndex).toBe(MIDDLE);
  });
});

describe("editionStats", () => {
  it("null, dopóki gracz nie ma 5/5", () => {
    expect(editionStats(game(400, 4), [game(400, 4), game(100)])).toBeNull();
  });

  it("porównuje wyłącznie ukończone gry", () => {
    const games = [game(300), game(200), game(400), game(0, 1), game(50, 4)];
    expect(editionStats(game(300), games)).toEqual({ players: 3, percentile: 50 });
  });

  it("jedyna ukończona gra nie ma percentyla", () => {
    expect(editionStats(game(300), [game(300), game(10, 2)])).toEqual({
      players: 1,
      percentile: null,
    });
  });
});
