/** Teksty trybu W Okienko: liczby z jednostką, opis pomyłki i wynik do schowka. */

import type { OkienkoRound } from "./api";
import { scoreEmoji } from "./score-color";
import { isYearUnit } from "./scoring";
import { OKIENKO_MAX_SCORE } from "./types";

const numberFormat = new Intl.NumberFormat("pl-PL", { maximumFractionDigits: 1 });
const compactFormat = new Intl.NumberFormat("pl-PL", { notation: "compact" });
const pluralRules = new Intl.PluralRules("pl-PL");

/** 1440896 → „1 440 896”, 15.5 → „15,5”. Liczby czterocyfrowe (więc i lata) bez spacji. */
export function formatNumber(value: number): string {
  return numberFormat.format(value);
}

// ─── Jednostki ────────────────────────────────────────────────────────────────

/** Formy dla: 1 gol, 2 gole, 5 goli. */
type UnitForms = readonly [one: string, few: string, many: string];

/** Klucz to `unitLabel` pytania. Nowa jednostka w data/editions wymaga tu wpisu (pilnuje test). */
const UNIT_FORMS: Readonly<Record<string, UnitForms>> = {
  gole: ["gol", "gole", "goli"],
  sekundy: ["sekunda", "sekundy", "sekund"],
  widzowie: ["widz", "widzów", "widzów"],
};

const YEAR_FORMS: UnitForms = ["rok", "lata", "lat"];

function pluralize(value: number, [one, few, many]: UnitForms): string {
  const rule = pluralRules.select(value);
  return rule === "one" ? one : rule === "few" ? few : many;
}

export function hasUnitForms(unitLabel: string): boolean {
  return isYearUnit(unitLabel) || unitLabel in UNIT_FORMS;
}

/** „16 goli”, „1970 rok”. Nieznana jednostka zostaje bez odmiany: „16 (rzuty rożne)”. */
export function formatWithUnit(value: number, unitLabel: string | null): string {
  const number = formatNumber(value);
  if (unitLabel === null) return number;
  if (isYearUnit(unitLabel)) return `${number} rok`;
  const forms = UNIT_FORMS[unitLabel];
  return forms ? `${number} ${pluralize(value, forms)}` : `${number} (${unitLabel})`;
}

// ─── Opis pomyłki ─────────────────────────────────────────────────────────────

/** Krotność ≥ 1: „1,02”, „1,4”, „25”, „1,2 tys.”. */
function formatMultiple(multiple: number): string {
  if (multiple >= 1000) return compactFormat.format(multiple);
  // Tuż nad 1 jedno miejsce po przecinku dałoby mylące „1× za wysoko”.
  const maximumFractionDigits = multiple < 1.1 ? 2 : multiple < 10 ? 1 : 0;
  return new Intl.NumberFormat("pl-PL", { maximumFractionDigits }).format(multiple);
}

type Miss = Pick<OkienkoRound, "difference" | "ratio" | "direction" | "zone">;

/** Jednozdaniowy opis pomyłki pod wynikiem rundy. */
export function formatMiss({ difference, ratio, direction, zone }: Miss): string {
  if (direction === "exact") return "Trafienie w punkt!";

  const size = Math.abs(difference);
  const isLow = direction === "low";

  // Pełne 100 pkt mimo drobnej różnicy: krotność sugerowałaby pomyłkę.
  if (zone === "OKIENKO") return `Prawie w punkt (${isLow ? "−" : "+"}${formatNumber(size)})`;
  // `null` mają tylko pytania o rok.
  if (ratio === null) {
    const years = `${formatNumber(size)} ${pluralize(size, YEAR_FORMS)}`;
    return `${years} za ${isLow ? "wcześnie" : "późno"}`;
  }
  if (ratio === 0) return "Strzał na zero";
  return isLow
    ? `${formatMultiple(1 / ratio)}× za nisko`
    : `${formatMultiple(ratio)}× za wysoko`;
}

// ─── Tekst do schowka ─────────────────────────────────────────────────────────

export interface OkienkoShare {
  editionNumber: number;
  totalScore: number;
  rounds: readonly Pick<OkienkoRound, "points">[];
  /** `null`, gdy nie ma się jeszcze z kim porównać; linia wtedy znika. */
  percentile: number | null;
  url: string;
}

/** Krótki wynik do wklejenia, bez treści pytań i odpowiedzi. Układ jak w Piłkarskiej Niszy. */
export function formatOkienkoShareText(share: OkienkoShare): string {
  const lines = [
    `W Okienko #${share.editionNumber}`,
    `Wynik: ${share.totalScore} / ${OKIENKO_MAX_SCORE} pkt`,
    share.rounds.map((r) => scoreEmoji(r.points)).join(""),
  ];
  if (share.percentile !== null) lines.push(`Lepiej niż ${share.percentile}% graczy`);
  return [...lines, share.url].join("\n");
}
