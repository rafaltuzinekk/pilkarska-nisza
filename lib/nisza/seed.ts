/**
 * Czysta logika seeda Niszy: walidacja plików edycji i mapowanie na wiersze bazy.
 * Zapis do Supabase jest w scripts/seed-nisza.ts.
 */

import type { NiszaAnswer, NiszaEdition, NiszaQuestion, NiszaTier } from "./types";
import { validateNiszaEdition } from "./validate";

/** Plik z data/editions/ po JSON.parse, jeszcze bez gwarancji kształtu. */
export interface EditionFile {
  fileName: string;
  data: unknown;
}

export interface QuestionRow {
  edition_id: string;
  order_index: number;
  prompt_text: string;
  hint_category: string;
}

/** Celowo bez picks_count: upsert nie rusza kolumn, których nie wysyłamy. */
export interface AnswerRow {
  question_id: string;
  canonical_name: string;
  aliases: string[];
  tier: NiszaTier;
  points: number;
  is_golden: boolean;
  prior_percent: number;
  note: string | null;
}

/** Odpowiedź, która już jest w bazie. */
export interface ExistingAnswer {
  id: string;
  canonical_name: string;
  picks_count: number;
}

function validateFile(data: unknown): string[] {
  try {
    return validateNiszaEdition(data as NiszaEdition);
  } catch {
    // Walidator zakłada kształt NiszaEdition; brak np. tablicy questions kończy się wyjątkiem.
    return ["Plik nie ma struktury edycji (editionNumber, dateKey, questions, mockHistogramBuckets)"];
  }
}

/**
 * Sprawdza wszystkie pliki naraz i zwraca edycje posortowane po numerze.
 * Rzuca jeden błąd z pełną listą problemów, więc zły plik zatrzymuje seed przed zapisem.
 */
export function prepareEditions(files: readonly EditionFile[]): NiszaEdition[] {
  if (files.length === 0) throw new Error("Brak plików edycji do wczytania");

  const errors: string[] = [];
  const editions: NiszaEdition[] = [];
  const numberOwners = new Map<number, string>();
  const dateOwners = new Map<string, string>();

  for (const { fileName, data } of files) {
    const fileErrors = validateFile(data);
    if (fileErrors.length > 0) {
      errors.push(...fileErrors.map((e) => `${fileName}: ${e}`));
      continue;
    }
    const edition = data as NiszaEdition;

    const sameNumber = numberOwners.get(edition.editionNumber);
    if (sameNumber) {
      errors.push(`${fileName}: numer edycji ${edition.editionNumber} jest już w pliku ${sameNumber}`);
    }
    const sameDate = dateOwners.get(edition.dateKey);
    if (sameDate) errors.push(`${fileName}: data ${edition.dateKey} jest już w pliku ${sameDate}`);

    numberOwners.set(edition.editionNumber, fileName);
    dateOwners.set(edition.dateKey, fileName);
    editions.push(edition);
  }

  if (errors.length > 0) {
    throw new Error(`Walidacja edycji nie przeszła:\n${errors.map((e) => `  - ${e}`).join("\n")}`);
  }
  return editions.sort((a, b) => a.editionNumber - b.editionNumber);
}

export function toQuestionRow(question: NiszaQuestion, editionId: string): QuestionRow {
  return {
    edition_id: editionId,
    order_index: question.orderIndex,
    prompt_text: question.prompt,
    hint_category: question.hintCategory,
  };
}

function toAnswerRow(answer: NiszaAnswer, questionId: string): AnswerRow {
  return {
    question_id: questionId,
    canonical_name: answer.canonicalName,
    aliases: answer.aliases,
    tier: answer.tier,
    points: answer.points,
    is_golden: answer.isGolden,
    prior_percent: answer.priorPercent,
    note: answer.note ?? null,
  };
}

/**
 * Wiersze odpowiedzi w dwóch partiach do zapisania po kolei. Złota Piłka idzie osobno na końcu:
 * gdy przechodzi na inną odpowiedź, poprzednia musi najpierw stracić is_golden,
 * inaczej zapis naruszy indeks „maksymalnie jedna Złota Piłka na pytanie”.
 */
export function toAnswerBatches(
  question: NiszaQuestion,
  questionId: string,
): { regular: AnswerRow[]; golden: AnswerRow[] } {
  const rows = question.answers.map((a) => toAnswerRow(a, questionId));
  return {
    regular: rows.filter((r) => !r.is_golden),
    golden: rows.filter((r) => r.is_golden),
  };
}

/**
 * Co zrobić z odpowiedziami z bazy, których nie ma już w pliku:
 * bez wyborów graczy można je usunąć, z wyborami blokują aktualizację (nie kasujemy statystyk).
 */
export function planAnswerSync(
  existing: readonly ExistingAnswer[],
  incoming: readonly Pick<NiszaAnswer, "canonicalName">[],
): { toDelete: ExistingAnswer[]; blocked: ExistingAnswer[] } {
  const names = new Set(incoming.map((a) => a.canonicalName));
  const stale = existing.filter((a) => !names.has(a.canonical_name));
  return {
    toDelete: stale.filter((a) => a.picks_count === 0),
    blocked: stale.filter((a) => a.picks_count > 0),
  };
}
