import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  formatMiss,
  formatNumber,
  formatOkienkoShareText,
  formatWithUnit,
  hasUnitForms,
} from "./format";
import { scoreColor, scoreEmoji, scoreHue } from "./score-color";
import { scoreGuess } from "./scoring";
import { ZONE_LABELS } from "./types";

/** Intl wstawia twarde spacje; w testach porównujemy zwykłe. */
const plain = (text: string) => text.replace(/[\u00a0\u202f]/g, " ");
const miss = (guess: number, correctValue: number, unitLabel = "gole") =>
  plain(formatMiss(scoreGuess(guess, correctValue, unitLabel)));

describe("formatMiss", () => {
  it("idealne trafienie", () => {
    expect(miss(16, 16)).toBe("Trafienie w punkt!");
    expect(miss(1970, 1970, "rok")).toBe("Trafienie w punkt!");
  });

  it("100 pkt mimo drobnej różnicy to nie pomyłka", () => {
    expect(scoreGuess(540, 539, "sekundy").points).toBe(100);
    expect(miss(540, 539, "sekundy")).toBe("Prawie w punkt (+1)");
    expect(miss(538, 539, "sekundy")).toBe("Prawie w punkt (−1)");
    expect(miss(1430000, 1440896, "widzowie")).toBe("Prawie w punkt (−10 896)");
  });

  it("strzał 0 bez dzielenia przez zero", () => {
    expect(miss(0, 16)).toBe("Strzał na zero");
  });

  it("lata z odmianą", () => {
    expect(miss(1969, 1970, "rok")).toBe("1 rok za wcześnie");
    expect(miss(1967, 1970, "rok")).toBe("3 lata za wcześnie");
    expect(miss(1975, 1970, "rok")).toBe("5 lat za późno");
    expect(miss(1992, 1970, "rok")).toBe("22 lata za późno");
    expect(miss(0, 1970, "rok")).toBe("1970 lat za wcześnie");
  });

  it("krotność w obie strony", () => {
    expect(miss(22, 16)).toBe("1,4× za wysoko");
    expect(miss(245, 539, "sekundy")).toBe("2,2× za nisko");
    expect(miss(400, 16)).toBe("25× za wysoko");
  });

  it("drobna pomyłka nie wygląda jak „1×”", () => {
    expect(miss(175, 172)).toBe("1,02× za wysoko");
    expect(miss(169, 172)).toBe("1,02× za nisko");
  });

  it("bardzo duże krotności są skracane", () => {
    expect(miss(19200, 16)).toBe("1,2 tys.× za wysoko");
    expect(miss(999_999_999_999, 16)).toBe("62 mld× za wysoko");
    expect(miss(1, 1440896, "widzowie")).toBe("1,4 mln× za nisko");
  });
});

describe("formatWithUnit", () => {
  it("odmienia jednostkę", () => {
    const format = (value: number, unit: string | null) => plain(formatWithUnit(value, unit));
    expect([1, 2, 12, 16, 172].map((n) => format(n, "gole"))).toEqual([
      "1 gol",
      "2 gole",
      "12 goli",
      "16 goli",
      "172 gole",
    ]);
    expect(format(539, "sekundy")).toBe("539 sekund");
    expect(format(1440896, "widzowie")).toBe("1 440 896 widzów");
    expect(format(1970, "rok")).toBe("1970 rok");
  });

  it("brak lub nieznana jednostka", () => {
    expect(formatWithUnit(16, null)).toBe("16");
    expect(formatWithUnit(16, "rzuty rożne")).toBe("16 (rzuty rożne)");
  });

  it("każda jednostka z data/editions ma swoje formy", () => {
    const folder = new URL("../../data/editions/", import.meta.url);
    const units = readdirSync(folder)
      .filter((name) => name.startsWith("okienko-"))
      .flatMap((name) => {
        const edition = JSON.parse(readFileSync(new URL(name, folder), "utf8"));
        return edition.questions.map((q: { unitLabel: string }) => q.unitLabel) as string[];
      });
    expect(units.length).toBeGreaterThan(0);
    expect(units.filter((unit) => !hasUnitForms(unit))).toEqual([]);
  });

  it("mediana z połówką", () => {
    expect(formatNumber(15.5)).toBe("15,5");
  });
});

describe("skala celności", () => {
  it("odcień rośnie od czerwonego do zielonego i nie wychodzi poza skalę", () => {
    const hues = Array.from({ length: 101 }, (_, points) => scoreHue(points));
    expect(hues[0]).toBeLessThan(10);
    expect(hues[25]).toBeLessThan(40); // pomarańczowy
    expect(Math.abs(hues[50] - 55)).toBeLessThan(8); // żółty
    expect(hues[100]).toBeGreaterThan(120);
    expect(hues).toEqual([...hues].sort((a, b) => a - b));
    expect(scoreHue(-5)).toBe(hues[0]);
    expect(scoreHue(140)).toBe(hues[100]);
    expect(scoreColor(0, 0.16)).toBe("hsl(4 72% 58% / 0.16)");
  });

  it("emoji w 4 krokach", () => {
    expect([0, 24, 25, 49, 50, 74, 75, 100].map(scoreEmoji).join("")).toBe("🔴🔴🟠🟠🟡🟡🟢🟢");
  });
});

describe("formatOkienkoShareText", () => {
  const share = {
    editionNumber: 1,
    totalScore: 255,
    rounds: [100, 88, 55, 12, 0].map((points) => ({ points })),
    percentile: 80,
    url: "https://przyklad.pl/okienko",
  };

  it("pełny tekst", () => {
    expect(formatOkienkoShareText(share)).toBe(
      [
        "W Okienko #1",
        "Wynik: 255 / 500 pkt",
        "🟢🟢🟡🔴🔴",
        "Lepiej niż 80% graczy",
        "https://przyklad.pl/okienko",
      ].join("\n"),
    );
  });

  it("bez percentyla znika tylko jego linia", () => {
    const text = formatOkienkoShareText({ ...share, percentile: null });
    expect(text.split("\n")).toHaveLength(4);
    expect(text).not.toContain("graczy");
  });

  it("nie zawiera nazw stref ani odpowiedzi", () => {
    const rounds = [{ points: 100, correctValue: 1440896, zoneLabel: ZONE_LABELS.OKIENKO }];
    const text = formatOkienkoShareText({ ...share, rounds });
    expect(text).not.toContain("1440896");
    for (const label of Object.values(ZONE_LABELS)) expect(text).not.toContain(label);
  });
});
