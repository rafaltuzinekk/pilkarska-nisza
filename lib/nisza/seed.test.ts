import { describe, expect, it } from "vitest";
import edition001 from "../../data/editions/nisza-001.json";
import { planAnswerSync, prepareEditions, toAnswerBatches, toQuestionRow } from "./seed";
import type { NiszaEdition } from "./types";

const clone = (changes: Partial<NiszaEdition> = {}): NiszaEdition => ({
  ...structuredClone(edition001 as NiszaEdition),
  ...changes,
});

describe("prepareEditions", () => {
  it("przepuszcza poprawne edycje i sortuje je po numerze", () => {
    const result = prepareEditions([
      { fileName: "b.json", data: clone({ editionNumber: 2, dateKey: "2026-12-17" }) },
      { fileName: "a.json", data: clone() },
    ]);
    expect(result.map((e) => e.editionNumber)).toEqual([1, 2]);
  });

  it("zgłasza błędy ze wszystkich plików naraz, z nazwą pliku", () => {
    const bad = clone({ dateKey: "2026-13-01" });
    const run = () =>
      prepareEditions([
        { fileName: "zla-data.json", data: bad },
        { fileName: "pusty.json", data: {} },
        { fileName: "null.json", data: null },
      ]);
    expect(run).toThrow(/zla-data\.json: Niepoprawny klucz dnia/);
    expect(run).toThrow(/pusty\.json: Plik nie ma struktury edycji/);
    expect(run).toThrow(/null\.json: Plik nie ma struktury edycji/);
  });

  it("wykrywa powtórzony numer i datę między plikami", () => {
    const run = () =>
      prepareEditions([
        { fileName: "a.json", data: clone() },
        { fileName: "b.json", data: clone() },
      ]);
    expect(run).toThrow(/b\.json: numer edycji 1 jest już w pliku a\.json/);
    expect(run).toThrow(/b\.json: data .* jest już w pliku a\.json/);
  });

  it("odrzuca pusty zestaw plików", () => {
    expect(() => prepareEditions([])).toThrow(/Brak plików/);
  });
});

describe("mapowanie na wiersze bazy", () => {
  const question = clone().questions[2];

  it("pytanie", () => {
    expect(toQuestionRow(question, "ed-1")).toEqual({
      edition_id: "ed-1",
      order_index: 3,
      prompt_text: question.prompt,
      hint_category: "Piłkarze",
    });
  });

  it("odpowiedź: komplet kolumn, bez picks_count, brak ciekawostki = null", () => {
    const { regular } = toAnswerBatches(question, "q-3");
    expect(regular.find((r) => r.canonical_name === "Kamil Glik")).toEqual({
      question_id: "q-3",
      canonical_name: "Kamil Glik",
      aliases: ["Glik"],
      tier: "WYJSCIOWA_11",
      points: 55,
      is_golden: false,
      prior_percent: 2.9,
      note: null,
    });
  });

  it("Złota Piłka trafia do osobnej partii, razem z ciekawostką", () => {
    const { regular, golden } = toAnswerBatches(question, "q-3");
    expect(golden.map((r) => r.canonical_name)).toEqual(["Tomasz Dziubiński"]);
    expect(golden[0].note).toBeTruthy();
    expect(regular.some((r) => r.is_golden)).toBe(false);
    expect(regular.length + golden.length).toBe(question.answers.length);
  });

  it("pytanie 3 zawiera uzupełnionych strzelców", () => {
    const names = question.answers.map((a) => a.canonicalName);
    expect(names).toEqual(expect.arrayContaining(["Oskar Kubiak", "Kamil Glik", "Marek Citko"]));
  });
});

describe("planAnswerSync", () => {
  const incoming = [{ canonicalName: "Legia Warszawa" }];

  it("zostawia odpowiedzi obecne w pliku", () => {
    const existing = [{ id: "1", canonical_name: "Legia Warszawa", picks_count: 7 }];
    expect(planAnswerSync(existing, incoming)).toEqual({ toDelete: [], blocked: [] });
  });

  it("usuwa nieaktualne bez wyborów, a z wyborami graczy blokuje", () => {
    const unused = { id: "2", canonical_name: "Pogoń Szczecin", picks_count: 0 };
    const picked = { id: "3", canonical_name: "Legia", picks_count: 4 };
    expect(planAnswerSync([unused, picked], incoming)).toEqual({
      toDelete: [unused],
      blocked: [picked],
    });
  });
});
