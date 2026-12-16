import { describe, expect, it } from "vitest";
import mock from "../../data/editions/nisza-001.json";
import { NISZA_TIERS, TIER_IDS, type NiszaEdition } from "./types";
import { validateNiszaEdition } from "./validate";

const edition = mock as NiszaEdition;
const clone = (): NiszaEdition => structuredClone(edition);

describe("progi Piłkarskiej Niszy", () => {
  it("rosną zgodnie z hierarchią i kończą się na Złotej Piłce za 100 pkt", () => {
    const points = TIER_IDS.map((t) => NISZA_TIERS[t].points);
    expect(points).toEqual([10, 30, 55, 85, 100]);
    expect(TIER_IDS.map((t) => NISZA_TIERS[t].rank)).toEqual([0, 1, 2, 3, 4]);
  });
});

describe("paczka startowa data/editions/nisza-001.json", () => {
  it("przechodzi walidację bez błędów", () => {
    expect(validateNiszaEdition(edition)).toEqual([]);
  });

  it("każde z 5 pytań ma dokładnie jedną Złotą Piłkę", () => {
    for (const q of edition.questions) {
      expect(q.answers.filter((a) => a.isGolden)).toHaveLength(1);
    }
  });

  it("ma oczekiwane Złote Piłki", () => {
    const golden = edition.questions.map((q) => q.answers.find((a) => a.isGolden)!.canonicalName);
    expect(golden).toEqual([
      "Steaua Bukareszt",
      "Urugwaj",
      "Tomasz Dziubiński",
      "Garbarnia Kraków",
      "Josef Masopust",
    ]);
  });

  it("każda Złota Piłka ma ciekawostkę", () => {
    for (const q of edition.questions) {
      expect(q.answers.find((a) => a.isGolden)?.note?.trim()).toBeTruthy();
    }
  });

  it("pule mają pełne listy zwycięzców (stan na grudzień 2026)", () => {
    const sizes = edition.questions.map((q) => q.answers.length);
    // 24 zwycięzców PE/LM, 8 mistrzów świata, 20 mistrzów Polski, 48 laureatów Złotej Piłki.
    expect([sizes[0], sizes[1], sizes[3], sizes[4]]).toEqual([24, 8, 20, 48]);
  });

  it("nie zawiera klubów, które nigdy nie wygrały", () => {
    const names = (i: number) => edition.questions[i].answers.map((a) => a.canonicalName);
    expect(names(0)).not.toContain("Malmö FF");
    expect(names(3)).not.toContain("Pogoń Szczecin");
  });

  it("histogram: 20 kubełków po 25 pkt od 0 do 500", () => {
    const b = edition.mockHistogramBuckets;
    expect(b).toHaveLength(20);
    expect(b[0]).toMatchObject({ min: 0, max: 24 });
    expect(b[19]).toMatchObject({ min: 475, max: 500 });
  });
});

describe("validateNiszaEdition wykrywa błędy", () => {
  it("dwie Złote Piłki w pytaniu", () => {
    const e = clone();
    const a = e.questions[1].answers[0];
    Object.assign(a, { tier: "ZLOTA_PILKA", points: 100, isGolden: true });
    expect(validateNiszaEdition(e).join("\n")).toMatch(/Złotych Piłek jest 2/);
  });

  it("brak Złotej Piłki", () => {
    const e = clone();
    const g = e.questions[0].answers.find((a) => a.isGolden)!;
    Object.assign(g, { tier: "KAPITAN", points: 85, isGolden: false });
    expect(validateNiszaEdition(e).join("\n")).toMatch(/Złotych Piłek jest 0/);
  });

  it("Złota Piłka, która nie jest najrzadsza", () => {
    const e = clone();
    e.questions[0].answers[0].priorPercent = 0.01;
    expect(validateNiszaEdition(e).join("\n")).toMatch(/nie jest najrzadsza/);
  });

  it("punkty niezgodne z progiem", () => {
    const e = clone();
    e.questions[2].answers[0].points = 99;
    expect(validateNiszaEdition(e).join("\n")).toMatch(/99 pkt nie zgadza się/);
  });

  it("nieznany próg", () => {
    const e = clone();
    (e.questions[2].answers[0] as { tier: string }).tier = "REZERWA";
    expect(validateNiszaEdition(e).join("\n")).toMatch(/nieznany próg/);
  });

  it("kolizja aliasów między odpowiedziami (np. po normalizacji)", () => {
    const e = clone();
    e.questions[3].answers[1].aliases.push("legia"); // „Legia” należy już do Legii Warszawa
    expect(validateNiszaEdition(e).join("\n")).toMatch(/koliduje/);
  });

  it("zła liczba pytań i numeracja", () => {
    const e = clone();
    e.questions.pop();
    const errors = validateNiszaEdition(e).join("\n");
    expect(errors).toMatch(/4 pytań zamiast 5/);
    expect(errors).toMatch(/Numery pytań/);
  });

  it("zły klucz dnia", () => {
    const e = clone();
    e.dateKey = "2026-13-01";
    expect(validateNiszaEdition(e).join("\n")).toMatch(/klucz dnia/);
  });

  it("dziura w histogramie", () => {
    const e = clone();
    e.mockHistogramBuckets.splice(5, 1);
    expect(validateNiszaEdition(e).join("\n")).toMatch(/przerwa lub nakładanie/);
  });
});
