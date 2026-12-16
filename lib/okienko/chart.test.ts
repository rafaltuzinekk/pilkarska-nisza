import { describe, expect, it } from "vitest";
import { axisTicks, smoothDistribution } from "./chart";
import { axisPosition, questionStats } from "./stats";
import type { OkienkoQuestion, StoredGame } from "./types";

const question = (correctValue: number, unitLabel: string): OkienkoQuestion => ({
  id: "q1",
  orderIndex: 1,
  prompt: "",
  unitLabel,
  correctValue,
  note: null,
});
const game = (guess: number): StoredGame => ({
  totalScore: 0,
  guesses: [{ questionId: "q1", orderIndex: 1, guess, points: 0 }],
});

describe("axisPosition", () => {
  it("zgadza się ze znacznikami osi liczb", () => {
    const q = question(300, "gole");
    const positions = axisTicks("gole").map((t) => t.position);
    [30, 100, 300, 900, 3000].forEach((guess, i) =>
      expect(axisPosition(guess, q)).toBeCloseTo(positions[i], 6),
    );
  });

  it("zgadza się ze znacznikami osi lat", () => {
    const q = question(1970, "rok");
    const positions = axisTicks("rok").map((t) => t.position);
    [1920, 1950, 1970, 1990, 2020].forEach((guess, i) =>
      expect(axisPosition(guess, q)).toBeCloseTo(positions[i], 6),
    );
    expect(axisTicks("rok").flatMap((t) => t.lines)).toEqual(["−50", "−20", "Cel", "+20", "+50"]);
  });

  it("strzały spoza osi, także 0, stoją na jej krańcach", () => {
    const q = question(16, "gole");
    expect(axisPosition(0, q)).toBe(-1);
    expect(axisPosition(1_000_000, q)).toBe(1);
  });
});

describe("smoothDistribution", () => {
  it("szczyt jest tam, gdzie najwięcej strzałów, a wysokości mieszczą się w 0–1", () => {
    const q = question(300, "gole");
    const { distribution } = questionStats(q, [300, 300, 310, 90].map(game), 90);
    const { curve, heightAt } = smoothDistribution(distribution);
    const peak = curve.reduce((best, p) => (p.height > best.height ? p : best));
    expect(Math.abs(peak.position)).toBeLessThan(0.05);
    expect(curve.every((p) => p.height >= 0 && p.height <= 1)).toBe(true);
    expect(heightAt(axisPosition(90, q))).toBeGreaterThan(0.2);
    expect(heightAt(0.9)).toBeLessThan(0.01);
  });

  it("bez strzałów jest płaska", () => {
    const empty = questionStats(question(300, "gole"), [], 300).distribution;
    expect(smoothDistribution(empty).curve.every((p) => p.height === 0)).toBe(true);
  });
});
