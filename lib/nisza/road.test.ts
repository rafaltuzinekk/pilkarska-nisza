import { describe, expect, it } from "vitest";
import {
  BACKDROP_PARALLAX,
  cameraOffset,
  didAdvanceScenery,
  GROUND_PARALLAX,
  layerWidth,
  pointsToNextScenery,
  progressFraction,
  ROAD_ANCHOR,
  ROAD_TRACK_SCREENS,
  RUN_MAX_MS,
  RUN_MIN_MS,
  runDurationMs,
  sceneryBounds,
  sceneryIndexForScore,
} from "./road";
import { SCENERIES } from "./scenery";

const FACTORS = [GROUND_PARALLAX, BACKDROP_PARALLAX];

describe("progressFraction", () => {
  it("0–500 → 0–1 z przycięciem", () => {
    expect(progressFraction(0)).toBe(0);
    expect(progressFraction(250)).toBe(0.5);
    expect(progressFraction(500)).toBe(1);
    expect(progressFraction(-20)).toBe(0);
    expect(progressFraction(700)).toBe(1);
  });
});

describe("sceneryIndexForScore", () => {
  it("indeks zgodny z progami scenerii", () => {
    expect([0, 84, 167, 250, 334, 417, 500].map(sceneryIndexForScore)).toEqual([0, 1, 2, 3, 4, 5, 5]);
  });
});

describe("didAdvanceScenery", () => {
  it("wykrywa wejście do dalszej scenerii", () => {
    expect(didAdvanceScenery(0, 84)).toBe(true);
    expect(didAdvanceScenery(80, 260)).toBe(true); // przeskok o dwie scenerie
  });

  it("brak awansu w obrębie scenerii, bez zmiany i przy spadku", () => {
    expect(didAdvanceScenery(84, 100)).toBe(false);
    expect(didAdvanceScenery(100, 100)).toBe(false);
    expect(didAdvanceScenery(300, 100)).toBe(false);
    expect(didAdvanceScenery(450, 500)).toBe(false);
  });
});

describe("pointsToNextScenery", () => {
  it("brakujące punkty do kolejnego progu", () => {
    expect(pointsToNextScenery(0)).toBe(84);
    expect(pointsToNextScenery(83)).toBe(1);
    expect(pointsToNextScenery(84)).toBe(83);
  });

  it("null na ostatniej scenerii", () => {
    expect(pointsToNextScenery(417)).toBeNull();
    expect(pointsToNextScenery(500)).toBeNull();
  });
});

describe("cameraOffset", () => {
  it("od 0 do pełnej trasy razy współczynnik", () => {
    for (const f of FACTORS) {
      expect(cameraOffset(0, f)).toBe(0);
      expect(cameraOffset(500, f)).toBeCloseTo(ROAD_TRACK_SCREENS * f);
    }
  });

  it("rośnie monotonicznie, tło wolniej niż murawa", () => {
    let prev = -1;
    for (let score = 0; score <= 500; score += 10) {
      const offset = cameraOffset(score);
      expect(offset).toBeGreaterThan(prev);
      expect(cameraOffset(score, BACKDROP_PARALLAX)).toBeLessThanOrEqual(offset);
      prev = offset;
    }
  });

  it("piłkarz na mecie nadal mieści się w warstwie", () => {
    for (const f of FACTORS) {
      expect(cameraOffset(500, f) + 1).toBeLessThanOrEqual(layerWidth(f));
    }
  });
});

describe("sceneryBounds", () => {
  it("odcinki są ciągłe i pokrywają całą warstwę", () => {
    for (const f of FACTORS) {
      let cursor = 0;
      for (const s of SCENERIES) {
        const span = sceneryBounds(s.index, f);
        expect(span.start).toBeCloseTo(cursor);
        expect(span.width).toBeGreaterThan(0);
        cursor = span.start + span.width;
      }
      expect(cursor).toBeCloseTo(layerWidth(f));
    }
  });

  it("granica scenerii wypada pod piłkarzem w chwili osiągnięcia progu", () => {
    for (const f of FACTORS) {
      for (const s of SCENERIES.slice(1)) {
        expect(sceneryBounds(s.index, f).start).toBeCloseTo(cameraOffset(s.minScore, f) + ROAD_ANCHOR);
      }
    }
  });
});

describe("runDurationMs", () => {
  it("0, gdy wynik nie wzrósł", () => {
    expect(runDurationMs(120, 120)).toBe(0);
    expect(runDurationMs(120, 50)).toBe(0);
  });

  it("w zakresie 1100–1400 ms, dłużej dla większego przyrostu", () => {
    expect(runDurationMs(0, 10)).toBe(1130);
    expect(runDurationMs(0, 100)).toBe(RUN_MAX_MS);
    expect(runDurationMs(0, 55)).toBeGreaterThan(runDurationMs(0, 30));
    for (const delta of [10, 30, 55, 85, 100]) {
      const ms = runDurationMs(200, 200 + delta);
      expect(ms).toBeGreaterThanOrEqual(RUN_MIN_MS);
      expect(ms).toBeLessThanOrEqual(RUN_MAX_MS);
    }
  });
});
