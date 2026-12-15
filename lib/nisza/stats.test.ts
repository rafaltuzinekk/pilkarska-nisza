import { describe, expect, it } from "vitest";
import { getNiszaEdition } from "./edition";
import type { NiszaRoundResult } from "./game";
import {
  activeBucketIndex,
  filterAnswers,
  formatPlayerPercent,
  formatShareText,
  rarestPick,
  scorePercentile,
  tierCounts,
} from "./stats";
import type { NiszaAnswer, NiszaTier } from "./types";

const edition = getNiszaEdition();
const buckets = edition.mockHistogramBuckets;
const tiers = (...list: (NiszaTier | null)[]) => list.map((tier) => ({ tier }));

describe("activeBucketIndex", () => {
  it("granice kubełków", () => {
    const at = (score: number) => activeBucketIndex(buckets, score);
    expect([0, 24, 25, 365, 474, 475, 499, 500].map(at)).toEqual([0, 0, 1, 14, 18, 19, 19, 19]);
  });

  it("wynik spoza zakresu jest przycinany", () => {
    expect(activeBucketIndex(buckets, -5)).toBe(0);
    expect(activeBucketIndex(buckets, 900)).toBe(19);
  });

  it("brak kubełków", () => {
    expect(activeBucketIndex([], 100)).toBe(-1);
  });
});

describe("scorePercentile", () => {
  it("niższe kubełki + połowa kubełka gracza", () => {
    const simple = [
      { min: 0, max: 249, players: 60 },
      { min: 250, max: 500, players: 40 },
    ];
    expect(scorePercentile(simple, 100)).toBe(30);
    expect(scorePercentile(simple, 300)).toBe(80);
  });

  it("paczka mock: pełne procenty, najwyżej 99", () => {
    expect([0, 200, 365, 500].map((s) => scorePercentile(buckets, s))).toEqual([1, 55, 97, 99]);
  });

  it("nie ma z kim porównać → null", () => {
    expect(scorePercentile([], 100)).toBeNull();
    expect(scorePercentile(buckets.map((b) => ({ ...b, players: 0 })), 100)).toBeNull();
  });
});

describe("tierCounts", () => {
  it("progi od najwyższego, razem dają całą pulę", () => {
    const counts = tierCounts(edition.questions[0].answers);
    expect(counts).toEqual([
      { tier: "ZLOTA_PILKA", count: 1 },
      { tier: "KAPITAN", count: 4 },
      { tier: "WYJSCIOWA_11", count: 7 },
      { tier: "LAWKA", count: 6 },
      { tier: "TRYBUNA", count: 6 },
    ]);
    expect(counts.reduce((sum, c) => sum + c.count, 0)).toBe(24);
  });

  it("pomija progi bez odpowiedzi", () => {
    const answers = edition.questions[1].answers.filter((a) => a.tier !== "KAPITAN");
    expect(tierCounts(answers).map((c) => c.tier)).toEqual([
      "ZLOTA_PILKA",
      "WYJSCIOWA_11",
      "LAWKA",
      "TRYBUNA",
    ]);
    expect(tierCounts([])).toEqual([]);
  });
});

describe("filterAnswers", () => {
  const [clubs, nations, scorers] = edition.questions.map((q) => q.answers);
  const names = (answers: readonly NiszaAnswer[], tier: NiszaTier | null, query: string) =>
    filterAnswers(answers, { tier, query }).map((a) => a.canonicalName);

  it("bez filtra: cała pula, punkty malejąco, w progu od najrzadszej", () => {
    expect(names(nations, null, "")).toEqual([
      "Urugwaj",
      "Anglia",
      "Hiszpania",
      "Włochy",
      "Francja",
      "Argentyna",
      "Niemcy",
      "Brazylia",
    ]);
  });

  it("przy równych punktach i procentach decyduje polski alfabet", () => {
    const base = { ...nations[0], aliases: [] };
    const tied = ["Zagłębie", "Łódź", "Lech"].map((canonicalName) => ({ ...base, canonicalName }));
    expect(names(tied, null, "")).toEqual(["Lech", "Łódź", "Zagłębie"]);
  });

  it("szukanie ignoruje wielkość liter i polskie znaki", () => {
    expect(names(scorers, null, "BLASZCZ")).toEqual(["Jakub Błaszczykowski"]);
    expect(names(scorers, null, "krzynówek")).toEqual(["Jacek Krzynówek"]);
  });

  it("szukanie obejmuje aliasy", () => {
    expect(names(clubs, null, "czerwona gw")).toEqual(["Crvena Zvezda"]);
  });

  it("próg i szukanie razem", () => {
    expect(names(clubs, "TRYBUNA", "manchester")).toEqual(["Manchester United"]);
    expect(names(clubs, "KAPITAN", "manchester")).toEqual([]);
  });

  it("sama interpunkcja i spacje nie filtrują", () => {
    expect(names(nations, null, " -? ")).toHaveLength(8);
  });

  it("nie zmienia kolejności odpowiedzi w edycji", () => {
    const before = clubs.map((a) => a.id);
    filterAnswers(clubs, { tier: null, query: "" });
    expect(clubs.map((a) => a.id)).toEqual(before);
  });
});

describe("rarestPick", () => {
  const round = (
    orderIndex: number,
    points: number,
    priorPercent: number | null,
  ): NiszaRoundResult => ({
    questionId: `q${orderIndex}`,
    orderIndex,
    answerId: points > 0 ? `a${orderIndex}` : null,
    answerName: points > 0 ? `Odpowiedź ${orderIndex}` : null,
    tier: points > 0 ? "KAPITAN" : null,
    points,
    priorPercent,
    endReason: points > 0 ? "answered" : "timeout",
  });
  const pick = (...rounds: NiszaRoundResult[]) => rarestPick(rounds)?.orderIndex ?? null;

  it("najwięcej punktów, nawet gdy inna odpowiedź ma niższy procent", () => {
    expect(pick(round(1, 55, 0.1), round(2, 85, 0.9), round(3, 10, 30))).toBe(2);
  });

  it("remis: niższy procent graczy, potem wcześniejsza runda", () => {
    expect(pick(round(1, 85, 0.9), round(2, 85, 0.3), round(3, 85, 0.3))).toBe(2);
    expect(pick(round(1, 85, null), round(2, 85, 0.9))).toBe(2);
  });

  it("brak poprawnych odpowiedzi", () => {
    expect(pick(round(1, 0, null), round(2, 0, null))).toBeNull();
    expect(pick()).toBeNull();
  });
});

describe("formatPlayerPercent", () => {
  it("polski przecinek i najwyżej 1 miejsce po przecinku", () => {
    expect([30, 8.2, 0.87].map(formatPlayerPercent)).toEqual(["30%", "8,2%", "0,9%"]);
  });
});

describe("formatShareText", () => {
  it("pełny tekst", () => {
    const rounds = tiers("KAPITAN", "ZLOTA_PILKA", "WYJSCIOWA_11", "LAWKA", "KAPITAN");
    expect(formatShareText(1, 355, rounds, 97)).toBe(
      [
        "Piłkarska Nisza #1",
        "Wynik: 355 / 500 pkt (Europejska Arena)",
        "🟠🟡🔵🟢🟠",
        "Dalej niż 97% graczy",
      ].join("\n"),
    );
  });

  it("Trybuna i brak odpowiedzi", () => {
    expect(formatShareText(1, 10, tiers("TRYBUNA", null), 1)).toContain("\n⚪⬛\n");
  });

  it("bez rund i bez percentyla zostają dwie linie", () => {
    const short = "Piłkarska Nisza #7\nWynik: 0 / 500 pkt (Łąka)";
    expect(formatShareText(7, 0, null, null)).toBe(short);
    expect(formatShareText(7, 0, [], null)).toBe(short);
  });

  it("nie zdradza odpowiedzi", () => {
    const round = { tier: "ZLOTA_PILKA" as const, answerName: "Steaua Bukareszt" };
    expect(formatShareText(1, 100, [round], 15)).not.toContain("Steaua");
  });
});
