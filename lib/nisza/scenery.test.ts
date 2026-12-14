import { describe, expect, it } from "vitest";
import { SCENERIES, sceneryForScore } from "./scenery";

describe("sceneryForScore", () => {
  it("6 scenerii od Łąki po Stadion Finałowy", () => {
    expect(SCENERIES.map((s) => s.name)).toEqual([
      "Łąka",
      "Boisko wiejskie (B-klasa)",
      "Orlik / Stadion lokalny",
      "Stadion Ekstraklasy",
      "Europejska Arena",
      "Stadion Finałowy",
    ]);
    expect(SCENERIES.map((s) => s.minScore)).toEqual([0, 84, 167, 250, 334, 417]);
  });

  it("granice odcinków", () => {
    const at = (score: number) => sceneryForScore(score).index;
    expect([0, 83, 84, 166, 167, 250, 333, 334, 416, 417, 499, 500].map(at)).toEqual([
      0, 0, 1, 1, 2, 3, 3, 4, 4, 5, 5, 5,
    ]);
  });

  it("wartości spoza zakresu są przycinane", () => {
    expect(sceneryForScore(-10).name).toBe("Łąka");
    expect(sceneryForScore(900).name).toBe("Stadion Finałowy");
  });
});
