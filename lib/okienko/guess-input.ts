/** Pole liczbowe W Okienko: stan to same cyfry, a spacje tysięczne dochodzą tylko na ekranie. */

import { formatNumber } from "./format";
import { isYearUnit } from "./scoring";

/** 12 cyfr to zawsze mniej niż OKIENKO_MAX_GUESS, więc serwer przyjmie każdy wpis. */
const MAX_DIGITS = 12;
const MAX_YEAR_DIGITS = 4;

/** Same cyfry z wpisanego lub wklejonego tekstu, bez zer wiodących i nadmiaru. */
export function toGuessDigits(text: string, unitLabel: string | null): string {
  return text
    .replace(/\D/g, "")
    .replace(/^0+(?=\d)/, "")
    .slice(0, isYearUnit(unitLabel) ? MAX_YEAR_DIGITS : MAX_DIGITS);
}

/** Tekst w polu. Rok zawsze bez spacji: „1970”. */
export function formatGuessDigits(digits: string, unitLabel: string | null): string {
  return digits === "" || isYearUnit(unitLabel) ? digits : formatNumber(Number(digits));
}

/** Pozycja kursora w sformatowanym tekście tuż za cyfrą numer `digitCount`. */
export function caretAfterDigits(formatted: string, digitCount: number): number {
  let position = 0;
  for (let seen = 0; seen < digitCount && position < formatted.length; position++) {
    if (/\d/.test(formatted[position])) seen++;
  }
  return position;
}
