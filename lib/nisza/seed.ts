/**
 * Czysta logika seeda Niszy: walidacja plików edycji i mapowanie na wiersze bazy.
 * Zapis do Supabase jest w scripts/seed-nisza.ts.
 */

import { collectEditions, type EditionFile } from "../edition-files";
import type { NiszaAnswer, NiszaEdition, NiszaQuestion, NiszaTier } from "./types";
import { validateNiszaEdition } from "./validate";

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
    return ["Plik nie ma struktury edycji (editionNumber, dateKey, questions, histogramBuckets)"];
  }
}

/** Sprawdzone edycje Niszy posortowane po numerze; przy błędach rzuca wyjątek z pełną listą. */
export function prepareEditions(files: readonly EditionFile[]): NiszaEdition[] {
  return collectEditions<NiszaEdition>(files, validateFile);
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
