import { describe, expect, it } from "vitest";
import type { NiszaRoundResult } from "./game";
import { NISZA_RUN_VERSION, parseNiszaRun, serializeNiszaRun } from "./run";

const round: NiszaRoundResult = {
  questionId: "nisza-001-q1",
  orderIndex: 1,
  answerId: "q1-real-madryt",
  answerName: "Real Madryt",
  tier: "TRYBUNA",
  points: 10,
  priorPercent: 30,
  endReason: "answered",
};

const raw = serializeNiszaRun({
  version: NISZA_RUN_VERSION,
  dateKey: "2026-12-14",
  editionNumber: 1,
  rounds: [round],
});

describe("parseNiszaRun", () => {
  it("odczytuje zapis tego samego dnia i edycji", () => {
    expect(parseNiszaRun(raw, "2026-12-14", 1)?.rounds).toEqual([round]);
  });

  it("ignoruje wczorajszy przebieg lub inną edycję", () => {
    expect(parseNiszaRun(raw, "2026-12-15", 1)).toBeNull();
    expect(parseNiszaRun(raw, "2026-12-14", 2)).toBeNull();
  });

  it("brak danych, uszkodzony JSON, inna wersja lub wadliwe rundy → null", () => {
    expect(parseNiszaRun(null, "2026-12-14", 1)).toBeNull();
    expect(parseNiszaRun("{nie-json", "2026-12-14", 1)).toBeNull();
    expect(parseNiszaRun("null", "2026-12-14", 1)).toBeNull();
    const other = JSON.parse(raw);
    expect(parseNiszaRun(JSON.stringify({ ...other, version: 9 }), "2026-12-14", 1)).toBeNull();
    expect(
      parseNiszaRun(JSON.stringify({ ...other, rounds: [{ points: 1 }] }), "2026-12-14", 1),
    ).toBeNull();
  });
});
