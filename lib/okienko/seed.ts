/**
 * Czysta logika seeda W Okienko: walidacja plików edycji i mapowanie na wiersze bazy.
 * Zapis do Supabase jest w scripts/seed-okienko.ts.
 */

import { collectEditions, type EditionFile } from "../edition-files";
import { isDateKey } from "../time";
import { isValidGuess } from "./api";
import { isYearUnit } from "./scoring";
import { OKIENKO_QUESTION_COUNT } from "./types";

/** Pytanie w pliku data/editions/okienko-*.json. */
export interface OkienkoFileQuestion {
  orderIndex: number;
  prompt: string;
  correctValue: number;
  unitLabel: string;
  /** Ciekawostka po strzale, w bazie jako source_note. */
  note: string;
  /** Adresy stron potwierdzających liczbę. Zostają w pliku, nie trafiają do bazy. */
  sources: string[];
}

export interface OkienkoFileEdition {
  editionNumber: number;
  /** "RRRR-MM-DD" w czasie polskim. */
  dateKey: string;
  questions: OkienkoFileQuestion[];
}

export interface QuestionRow {
  edition_id: string;
  order_index: number;
  prompt_text: string;
  correct_value: number;
  unit_label: string;
  source_note: string;
}

/** Pytanie, które już jest w bazie. */
export interface ExistingQuestion {
  order_index: number;
  correct_value: number;
  unit_label: string | null;
}

function validateQuestion(q: OkienkoFileQuestion): string[] {
  const errors: string[] = [];
  const where = `Pytanie ${q.orderIndex}`;
  if (!q.prompt?.trim()) errors.push(`${where}: brak treści pytania`);
  if (!q.unitLabel?.trim()) errors.push(`${where}: brak jednostki`);
  if (!q.note?.trim()) errors.push(`${where}: brak ciekawostki`);
  if (!isValidGuess(q.correctValue) || q.correctValue === 0) {
    errors.push(`${where}: poprawna wartość musi być dodatnią liczbą całkowitą`);
  }
  if (!Array.isArray(q.sources) || !q.sources.some((s) => String(s).startsWith("https://"))) {
    errors.push(`${where}: brak źródła potwierdzającego liczbę`);
  }
  return errors;
}

/** Lista błędów po polsku; pusta = plik ma kształt OkienkoFileEdition. */
export function validateOkienkoEdition(data: unknown): string[] {
  const edition = data as OkienkoFileEdition | null;
  if (!Array.isArray(edition?.questions) || edition.questions.some((q) => !q)) {
    return ["Plik nie ma struktury edycji (editionNumber, dateKey, questions)"];
  }

  const errors: string[] = [];
  if (!Number.isInteger(edition.editionNumber) || edition.editionNumber < 1) {
    errors.push("Numer edycji musi być dodatnią liczbą całkowitą");
  }
  if (!isDateKey(String(edition.dateKey))) {
    errors.push(`Niepoprawny klucz dnia „${edition.dateKey}”`);
  }
  const actual = edition.questions.map((q) => q.orderIndex).sort((a, b) => a - b);
  const expected = Array.from({ length: OKIENKO_QUESTION_COUNT }, (_, i) => i + 1);
  if (actual.join(",") !== expected.join(",")) {
    errors.push(`Numery pytań to [${actual.join(", ")}] zamiast [${expected.join(", ")}]`);
  }
  return [...errors, ...edition.questions.flatMap(validateQuestion)];
}

/** Sprawdzone edycje posortowane po numerze; przy błędach rzuca wyjątek z pełną listą. */
export function prepareEditions(files: readonly EditionFile[]): OkienkoFileEdition[] {
  return collectEditions<OkienkoFileEdition>(files, validateOkienkoEdition);
}

export function toQuestionRow(question: OkienkoFileQuestion, editionId: string): QuestionRow {
  return {
    edition_id: editionId,
    order_index: question.orderIndex,
    prompt_text: question.prompt,
    correct_value: question.correctValue,
    unit_label: question.unitLabel,
    source_note: question.note,
  };
}

/**
 * Zmiany, po których zapisane już punkty graczy przestałyby się zgadzać: inna poprawna wartość
 * albo przejście między skalą lat a zwykłą. Seed odmawia ich, gdy edycja ma strzały.
 */
export function findScoringChanges(
  existing: readonly ExistingQuestion[],
  incoming: readonly OkienkoFileQuestion[],
): string[] {
  return existing.flatMap((row) => {
    const next = incoming.find((q) => q.orderIndex === row.order_index);
    if (!next) return [];
    const changes: string[] = [];
    if (next.correctValue !== row.correct_value) {
      changes.push(`pytanie ${row.order_index}: wartość ${row.correct_value} → ${next.correctValue}`);
    }
    if (isYearUnit(next.unitLabel) !== isYearUnit(row.unit_label)) {
      changes.push(
        `pytanie ${row.order_index}: jednostka „${row.unit_label}” → „${next.unitLabel}”`,
      );
    }
    return changes;
  });
}
