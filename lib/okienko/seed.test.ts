import { describe, expect, it } from "vitest";
import edition001 from "../../data/editions/okienko-001.json";
import { readEditionFiles } from "../../scripts/read-editions";
import { prepareEditions as prepareNiszaEditions } from "../nisza/seed";
import {
  findScoringChanges,
  prepareEditions,
  toQuestionRow,
  validateOkienkoEdition,
  type OkienkoFileEdition,
  type OkienkoFileQuestion,
} from "./seed";

const clone = (changes: Partial<OkienkoFileEdition> = {}): OkienkoFileEdition => ({
  ...structuredClone(edition001),
  ...changes,
});
const withFirst = (changes: Partial<OkienkoFileQuestion>) => {
  const edition = clone();
  Object.assign(edition.questions[0], changes);
  return validateOkienkoEdition(edition);
};

describe("pliki edycji", () => {
  it("Edycja #1 jest poprawna i ma zweryfikowane wartości", () => {
    expect(validateOkienkoEdition(edition001)).toEqual([]);
    expect(edition001).toMatchObject({ editionNumber: 1, dateKey: "2026-12-16" });
    expect(edition001.questions.map((q) => q.correctValue)).toEqual([16, 1970, 172, 539, 1440896]);
  });

  it("każdy seed widzi tylko pliki swojego trybu", async () => {
    const nisza = await readEditionFiles("nisza-");
    const okienko = await readEditionFiles("okienko-");
    expect(nisza.map((f) => f.fileName)).toContain("nisza-001.json");
    expect(okienko.map((f) => f.fileName)).toContain("okienko-001.json");
    expect(() => prepareNiszaEditions(nisza)).not.toThrow();
    expect(() => prepareEditions(okienko)).not.toThrow();
  });
});

describe("validateOkienkoEdition", () => {
  it("zły kształt pliku", () => {
    for (const data of [null, [], {}, { questions: [null] }]) {
      expect(validateOkienkoEdition(data)).toEqual([expect.stringMatching(/struktury edycji/)]);
    }
  });

  it("błędy edycji", () => {
    expect(validateOkienkoEdition(clone({ dateKey: "2026-13-01" }))[0]).toMatch(/klucz dnia/);
    expect(validateOkienkoEdition(clone({ editionNumber: 0 }))[0]).toMatch(/Numer edycji/);
    expect(
      validateOkienkoEdition(clone({ questions: clone().questions.slice(1) }))[0],
    ).toMatch(/\[2, 3, 4, 5\] zamiast \[1, 2, 3, 4, 5\]/);
  });

  it("błędy pytania", () => {
    for (const correctValue of [0, -5, 1.5, "16" as unknown as number]) {
      expect(withFirst({ correctValue })).toEqual([expect.stringMatching(/dodatnią liczbą/)]);
    }
    expect(withFirst({ prompt: " " })[0]).toMatch(/brak treści/);
    expect(withFirst({ unitLabel: "" })[0]).toMatch(/brak jednostki/);
    expect(withFirst({ note: "" })[0]).toMatch(/brak ciekawostki/);
    expect(withFirst({ sources: [] })[0]).toMatch(/brak źródła/);
  });
});

describe("zapis do bazy", () => {
  it("wiersz pytania ma komplet kolumn, bez źródeł", () => {
    const question = edition001.questions[0];
    expect(toQuestionRow(question, "ed-1")).toEqual({
      edition_id: "ed-1",
      order_index: 1,
      prompt_text: question.prompt,
      correct_value: 16,
      unit_label: "gole",
      source_note: question.note,
    });
  });

  it("wykrywa zmiany psujące zapisane punkty, a przepuszcza poprawki tekstu", () => {
    const { questions } = clone();
    const saved = { order_index: 1, correct_value: 16, unit_label: "gole" };
    expect(findScoringChanges([], questions)).toEqual([]);
    expect(findScoringChanges([{ ...saved, unit_label: "bramki" }], questions)).toEqual([]);
    expect(findScoringChanges([{ ...saved, correct_value: 15 }], questions)).toEqual([
      "pytanie 1: wartość 15 → 16",
    ]);
    expect(findScoringChanges([{ ...saved, unit_label: "rok" }], questions)).toHaveLength(1);
  });
});
