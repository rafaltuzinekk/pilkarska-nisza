import { describe, expect, it } from "vitest";
import { scoreGuess, YEAR_UNIT } from "./scoring";

const score = (guess: number, correct: number) => scoreGuess(guess, correct, "gole");
const scoreYear = (guess: number, correct = 1970) => scoreGuess(guess, correct, YEAR_UNIT);

describe("scoreGuess: zwykłe liczby", () => {
  it("trafienie co do jedności: 100 pkt, okienko, exact", () => {
    for (const value of [1, 14, 58_000, 1_440_896]) {
      expect(score(value, value)).toEqual({
        difference: 0,
        ratio: 1,
        direction: "exact",
        distance: 0,
        points: 100,
        zone: "OKIENKO",
      });
    }
  });

  it("ta sama krotność daje tyle samo punktów dla 14 i 58 000, w górę i w dół", () => {
    for (const factor of [0.5, 2, 4]) {
      const small = score(14 * factor, 14);
      const big = score(58_000 * factor, 58_000);
      expect(small.points).toBe(big.points);
      expect(small.zone).toBe(big.zone);
    }
    expect(score(7, 14).distance).toBe(score(28, 14).distance);
    expect(score(28, 14).points).toBe(49);
  });

  it.each([
    [10_100, "OKIENKO", 100],
    [9_900, "OKIENKO", 100],
    [10_101, "SLUPEK", 99],
    [11_000, "SLUPEK", 92],
    [11_001, "SWIATLO_BRAMKI", 92],
    [15_000, "SWIATLO_BRAMKI", 68],
    [15_001, "OBOK_SLUPKA", 68],
    [30_000, "OBOK_SLUPKA", 27],
    [30_001, "TRYBUNY", 27],
    [100_000, "TRYBUNY", 0],
    [1_000, "TRYBUNY", 0],
    [1_000_000_000_000, "TRYBUNY", 0],
  ])("granice stref: %i przy wyniku 10 000 → %s, %i pkt", (guess, zone, points) => {
    expect(score(guess, 10_000)).toMatchObject({ zone, points });
  });

  it("przy małych liczbach okienko oznacza dokładne trafienie", () => {
    expect(score(15, 14)).toMatchObject({ zone: "SLUPEK", direction: "high", difference: 1 });
    expect(score(13, 14)).toMatchObject({ zone: "SLUPEK", direction: "low", difference: -1 });
  });

  it("okienko bez trafienia co do jedności zachowuje kierunek", () => {
    expect(score(540, 539)).toMatchObject({ zone: "OKIENKO", points: 100, direction: "high" });
  });

  it("ratio opisuje krotność pomyłki", () => {
    expect(score(18, 10)).toMatchObject({ ratio: 1.8, direction: "high" });
    expect(1 / score(10, 24).ratio!).toBeCloseTo(2.4);
  });

  it("strzał 0: zero punktów, bez NaN", () => {
    expect(score(0, 16)).toEqual({
      difference: -16,
      ratio: 0,
      direction: "low",
      distance: Infinity,
      points: 0,
      zone: "TRYBUNY",
    });
  });
});

describe("scoreGuess: lata", () => {
  it.each([
    [1970, "OKIENKO", 100],
    [1971, "SLUPEK", 96],
    [1968, "SLUPEK", 92],
    [1973, "SWIATLO_BRAMKI", 88],
    [1962, "SWIATLO_BRAMKI", 71],
    [1979, "OBOK_SLUPKA", 67],
    [1947, "OBOK_SLUPKA", 29],
    [1946, "TRYBUNY", 27],
    [1920, "TRYBUNY", 0],
    [2026, "TRYBUNY", 0],
    [0, "TRYBUNY", 0],
  ])("%i zamiast 1970 → %s, %i pkt", (guess, zone, points) => {
    expect(scoreYear(guess)).toMatchObject({ zone, points });
  });

  it("zwraca różnicę w latach zamiast krotności", () => {
    expect(scoreYear(1967)).toMatchObject({ difference: -3, ratio: null, direction: "low" });
    expect(scoreYear(1970)).toMatchObject({ difference: 0, ratio: null, direction: "exact" });
  });
});
