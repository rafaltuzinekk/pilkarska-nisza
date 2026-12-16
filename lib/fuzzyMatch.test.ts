import { describe, expect, it } from "vitest";
import mock from "../data/editions/nisza-001.json";
import { editDistance, matchAnswer, maxTypos, normalizeText, type MatchResult } from "./fuzzyMatch";
import type { NiszaAnswer, NiszaEdition } from "./nisza/types";

const edition = mock as NiszaEdition;
const pool = (orderIndex: number) => edition.questions.find((q) => q.orderIndex === orderIndex)!.answers;

const LM = pool(1);
const MS = pool(2);
const POLACY_LM = pool(3);
const EKSTRAKLASA = pool(4);
const ZLOTA_PILKA = pool(5);

/** Skrót: status + nazwa kanoniczna dopasowanej odpowiedzi. */
function m(input: string, answers: NiszaAnswer[]): [MatchResult["status"], string?] {
  const r = matchAnswer(input, answers);
  return r.status === "none" ? ["none"] : [r.status, r.answer.canonicalName];
}

describe("normalizeText", () => {
  it("usuwa polskie znaki i wielkość liter", () => {
    expect(normalizeText("ŁKS Łódź")).toBe("lks lodz");
    expect(normalizeText("Zagłębie Częstochowa Śląsk Żółć")).toBe("zaglebie czestochowa slask zolc");
  });

  it("usuwa znaki obce", () => {
    expect(normalizeText("Malmö FF")).toBe("malmo ff");
    expect(normalizeText("Bayern München")).toBe("bayern munchen");
    expect(normalizeText("Modrić Nedvěd Dembélé Šuker Čech")).toBe("modric nedved dembele suker cech");
    expect(normalizeText("Ødegaard Großkreutz")).toBe("odegaard grosskreutz");
  });

  it("usuwa interpunkcję i nadmiarowe spacje", () => {
    expect(normalizeText("  Ballon   d'Or ")).toBe("ballon dor");
    expect(normalizeText("Paris Saint-Germain")).toBe("paris saint germain");
    expect(normalizeText("St. Pauli!!!")).toBe("st pauli");
    expect(normalizeText("\t\n ")).toBe("");
  });
});

describe("editDistance", () => {
  it("liczy wstawienia, usunięcia i zamiany", () => {
    expect(editDistance("", "abc")).toBe(3);
    expect(editDistance("steaua", "steua")).toBe(1);
    expect(editDistance("kitten", "sitting")).toBe(3);
  });

  it("zamiana sąsiednich liter to 1 błąd", () => {
    expect(editDistance("lewnadowski", "lewandowski")).toBe(1);
  });
});

describe("maxTypos", () => {
  it("krótkie wzorce bez tolerancji, dłuższe 1, długie 2", () => {
    expect([2, 4, 5, 8, 9, 20].map(maxTypos)).toEqual([0, 0, 1, 1, 2, 2]);
  });
});

describe("matchAnswer: exact (1. Enter)", () => {
  it("dokładna nazwa kanoniczna", () => {
    expect(m("Real Madryt", LM)).toEqual(["exact", "Real Madryt"]);
    expect(m("Steaua Bukareszt", LM)).toEqual(["exact", "Steaua Bukareszt"]);
  });

  it("ignoruje wielkość liter i spacje", () => {
    expect(m("  REAL   madryt ", LM)).toEqual(["exact", "Real Madryt"]);
  });

  it("ignoruje brak polskich znaków", () => {
    expect(m("robert lewandowski", POLACY_LM)).toEqual(["exact", "Robert Lewandowski"]);
    expect(m("Garbarnia Krakow", EKSTRAKLASA)).toEqual(["exact", "Garbarnia Kraków"]);
    expect(m("lks lodz", EKSTRAKLASA)).toEqual(["exact", "ŁKS Łódź"]);
    expect(m("Wlochy", MS)).toEqual(["exact", "Włochy"]);
  });

  it("ignoruje brak znaków obcych i interpunkcji", () => {
    expect(m("Luka Modric", ZLOTA_PILKA)).toEqual(["exact", "Luka Modrić"]);
    expect(m("Paris Saint Germain", LM)).toEqual(["exact", "Paris Saint-Germain"]);
    expect(m("karl heinz rummenigge", ZLOTA_PILKA)).toEqual(["exact", "Karl-Heinz Rummenigge"]);
  });
});

describe("matchAnswer: suggest przez alias (podmiana + 2. Enter)", () => {
  it("skróty klubowe", () => {
    expect(m("MU", LM)).toEqual(["suggest", "Manchester United"]);
    expect(m("Man Utd", LM)).toEqual(["suggest", "Manchester United"]);
    expect(m("psg", LM)).toEqual(["suggest", "Paris Saint-Germain"]);
    expect(m("BVB", LM)).toEqual(["suggest", "Borussia Dortmund"]);
    expect(m("HSV", LM)).toEqual(["suggest", "Hamburger SV"]);
  });

  it("PSV to PSV, nie PSG (krótkie skróty tylko dokładnie)", () => {
    expect(m("PSV", LM)).toEqual(["suggest", "PSV Eindhoven"]);
  });

  it("przydomki i samo nazwisko", () => {
    expect(m("Lewy", POLACY_LM)).toEqual(["suggest", "Robert Lewandowski"]);
    expect(m("lewandowski", POLACY_LM)).toEqual(["suggest", "Robert Lewandowski"]);
    expect(m("Messi", ZLOTA_PILKA)).toEqual(["suggest", "Lionel Messi"]);
    expect(m("Masopust", ZLOTA_PILKA)).toEqual(["suggest", "Josef Masopust"]);
  });

  it("nazwy obcojęzyczne i dawne", () => {
    expect(m("Real Madrid", LM)).toEqual(["suggest", "Real Madryt"]);
    expect(m("Red Star Belgrade", LM)).toEqual(["suggest", "Crvena Zvezda"]);
    expect(m("RFN", MS)).toEqual(["suggest", "Niemcy"]);
    expect(m("Uruguay", MS)).toEqual(["suggest", "Urugwaj"]);
    expect(m("Unia Chorzów", EKSTRAKLASA)).toEqual(["suggest", "Ruch Chorzów"]);
    expect(m("Igor Belanov", ZLOTA_PILKA)).toEqual(["suggest", "Igor Biełanow"]);
  });

  it("„Ronaldo” to sugestia, więc gracz może jeszcze poprawić na Cristiano", () => {
    expect(m("Ronaldo", ZLOTA_PILKA)).toEqual(["suggest", "Ronaldo Nazário"]);
    expect(m("Cristiano Ronaldo", ZLOTA_PILKA)).toEqual(["exact", "Cristiano Ronaldo"]);
  });
});

describe("matchAnswer: suggest przez literówki", () => {
  it("1 błąd w długiej nazwie", () => {
    expect(m("Steua Bukareszt", LM)).toEqual(["suggest", "Steaua Bukareszt"]);
    expect(m("Crwena Zvezda", LM)).toEqual(["suggest", "Crvena Zvezda"]);
    expect(m("Notingham Forest", LM)).toEqual(["suggest", "Nottingham Forest"]);
  });

  it("2 błędy w długiej nazwie", () => {
    expect(m("Notingam Forest", LM)).toEqual(["suggest", "Nottingham Forest"]);
    expect(m("Robert Lewandowsky", POLACY_LM)).toEqual(["suggest", "Robert Lewandowski"]);
  });

  it("zamiana sąsiednich liter", () => {
    expect(m("Lewnadowski", POLACY_LM)).toEqual(["suggest", "Robert Lewandowski"]);
  });

  it("literówka w aliasie (samo nazwisko)", () => {
    expect(m("Beckenbaur", ZLOTA_PILKA)).toEqual(["suggest", "Franz Beckenbauer"]);
    expect(m("Argentina", MS)).toEqual(["suggest", "Argentyna"]);
  });
});

describe("matchAnswer: none (spoza puli)", () => {
  it("kluby i piłkarze spoza poprawnej puli", () => {
    expect(m("Malmö FF", LM)).toEqual(["none"]);
    expect(m("Atletico Madryt", LM)).toEqual(["none"]);
    expect(m("Arsenal", LM)).toEqual(["none"]);
    expect(m("Holandia", MS)).toEqual(["none"]);
    expect(m("Pogoń Szczecin", EKSTRAKLASA)).toEqual(["none"]);
    expect(m("Zagłębie Sosnowiec", EKSTRAKLASA)).toEqual(["none"]);
    expect(m("Wisła Płock", EKSTRAKLASA)).toEqual(["none"]);
    expect(m("Pelé", ZLOTA_PILKA)).toEqual(["none"]);
    expect(m("Thierry Henry", ZLOTA_PILKA)).toEqual(["none"]);
    expect(m("Robert Lewandowski", ZLOTA_PILKA)).toEqual(["none"]);
  });

  it("pusty wpis i same białe znaki", () => {
    expect(m("", LM)).toEqual(["none"]);
    expect(m("   \t ", LM)).toEqual(["none"]);
    expect(m("!!! ...", LM)).toEqual(["none"]);
  });

  it("bardzo krótkie wejście, które nie jest aliasem", () => {
    expect(m("a", LM)).toEqual(["none"]);
    expect(m("xy", LM)).toEqual(["none"]);
    expect(m("MX", LM)).toEqual(["none"]);
    expect(m("Le", POLACY_LM)).toEqual(["none"]);
  });

  it("krótkie nazwy nie łapią literówek", () => {
    expect(m("Rach", EKSTRAKLASA)).toEqual(["none"]); // nie „Ruch”
    expect(m("Kake", ZLOTA_PILKA)).toEqual(["none"]); // nie „Kaká”
  });

  it("za dużo błędów", () => {
    expect(m("Stiała Bukarest", LM)).toEqual(["none"]);
  });
});

describe("matchAnswer: remis rozstrzygany deterministycznie", () => {
  const answer = (id: string, canonicalName: string, aliases: string[], priorPercent: number): NiszaAnswer => ({
    id,
    canonicalName,
    aliases,
    tier: "LAWKA",
    points: 30,
    isGolden: false,
    priorPercent,
  });

  it("przy równej odległości wygrywa nazwa kanoniczna przed aliasem", () => {
    const pool = [answer("b", "Bravo Team", ["Alpha Teen"], 50), answer("a", "Alpha Team", [], 1)];
    // „alpha teem” jest 1 błąd od kanonicznej „Alpha Team” i od aliasu „Alpha Teen”.
    expect(m("Alpha Teem", pool)).toEqual(["suggest", "Alpha Team"]);
  });

  it("potem wygrywa popularniejsza odpowiedź", () => {
    const pool = [answer("a", "Kowalski", [], 1), answer("b", "Kowalsky", [], 5)];
    expect(m("Kowalskj", pool)).toEqual(["suggest", "Kowalsky"]);
  });

  it("na końcu decyduje id, niezależnie od kolejności w puli", () => {
    const a = answer("a", "Nowacki", [], 3);
    const b = answer("b", "Nowacka", [], 3);
    expect(m("Nowackx", [a, b])).toEqual(["suggest", "Nowacki"]);
    expect(m("Nowackx", [b, a])).toEqual(["suggest", "Nowacki"]);
  });

  it("mniejsza odległość zawsze wygrywa", () => {
    const pool = [answer("a", "Kowalski", [], 90), answer("b", "Kowalczyk", [], 1)];
    expect(m("Kowalczy", pool)).toEqual(["suggest", "Kowalczyk"]);
  });
});
