/**
 * Seed Niszy: wczytuje data/editions/*.json i zapisuje edycje w Supabase.
 * Uruchomienie: npm run db:seed
 *
 * Można go powtarzać bez szkody: aktualizuje treść pytań i odpowiedzi, a nie rusza
 * nisza_submissions ani picks_count.
 */

import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import {
  planAnswerSync,
  prepareEditions,
  toAnswerBatches,
  toQuestionRow,
  type EditionFile,
  type ExistingAnswer,
} from "../lib/nisza/seed";
import type { NiszaEdition } from "../lib/nisza/types";
import { createSupabaseServerClient } from "../lib/supabase/server";

const EDITIONS_DIR = path.join(process.cwd(), "data", "editions");

type Db = ReturnType<typeof createSupabaseServerClient>;

interface ExistingQuestion {
  order_index: number;
  nisza_answers: ExistingAnswer[];
}

async function readEditionFiles(): Promise<EditionFile[]> {
  const names = (await readdir(EDITIONS_DIR)).filter((n) => n.endsWith(".json")).sort();
  return Promise.all(
    names.map(async (fileName) => {
      const text = await readFile(path.join(EDITIONS_DIR, fileName), "utf8");
      try {
        return { fileName, data: JSON.parse(text) as unknown };
      } catch (error) {
        throw new Error(`${fileName}: niepoprawny JSON (${(error as Error).message})`);
      }
    }),
  );
}

/** Zamienia błąd Supabase na wyjątek z informacją, który krok zawiódł. */
function check(error: { message: string } | null, step: string): void {
  if (error) throw new Error(`${step}: ${error.message}`);
}

/** Id edycji o danym numerze albo null. Pilnuje, żeby data nie należała do innej edycji. */
async function findEditionId(db: Db, edition: NiszaEdition): Promise<string | null> {
  const { data, error } = await db
    .from("daily_editions")
    .select("id, edition_number")
    .or(`edition_number.eq.${edition.editionNumber},play_date.eq.${edition.dateKey}`);
  check(error, "Odczyt edycji");

  const rows = (data ?? []) as { id: string; edition_number: number }[];
  const other = rows.find((r) => r.edition_number !== edition.editionNumber);
  if (other) {
    throw new Error(`Data ${edition.dateKey} jest już zajęta w bazie przez edycję #${other.edition_number}`);
  }
  return rows[0]?.id ?? null;
}

/** Id odpowiedzi do usunięcia. Przerywa, gdy nieaktualna odpowiedź ma już wybory graczy. */
async function findStaleAnswerIds(db: Db, edition: NiszaEdition, editionId: string): Promise<string[]> {
  const { data, error } = await db
    .from("nisza_questions")
    .select("order_index, nisza_answers(id, canonical_name, picks_count)")
    .eq("edition_id", editionId);
  check(error, "Odczyt istniejących odpowiedzi");

  const staleIds: string[] = [];
  const blocked: string[] = [];
  for (const row of (data ?? []) as ExistingQuestion[]) {
    const question = edition.questions.find((q) => q.orderIndex === row.order_index);
    const plan = planAnswerSync(row.nisza_answers, question?.answers ?? []);
    staleIds.push(...plan.toDelete.map((a) => a.id));
    blocked.push(
      ...plan.blocked.map((a) => `pytanie ${row.order_index}: „${a.canonical_name}” (wybory: ${a.picks_count})`),
    );
  }
  if (blocked.length > 0) {
    throw new Error(
      "W pliku brakuje odpowiedzi, które gracze już wybierali:\n" +
        blocked.map((b) => `  - ${b}`).join("\n") +
        "\nPrzywróć je w JSON albo, przy zmianie nazwy, najpierw popraw canonical_name w bazie.",
    );
  }
  return staleIds;
}

async function seedEdition(db: Db, edition: NiszaEdition): Promise<void> {
  let editionId = await findEditionId(db, edition);
  const isNew = editionId === null;

  if (editionId === null) {
    // Nieopublikowana do ostatniego kroku, żeby gracze nie zobaczyli niepełnej edycji.
    const { data, error } = await db
      .from("daily_editions")
      .insert({ edition_number: edition.editionNumber, play_date: edition.dateKey, is_published: false })
      .select("id")
      .single();
    check(error, "Utworzenie edycji");
    editionId = (data as { id: string }).id;
  } else {
    const staleIds = await findStaleAnswerIds(db, edition, editionId);
    if (staleIds.length > 0) {
      const { error } = await db.from("nisza_answers").delete().in("id", staleIds);
      check(error, "Usunięcie nieaktualnych odpowiedzi");
    }
  }

  const id = editionId;
  const { data: questionData, error: questionError } = await db
    .from("nisza_questions")
    .upsert(edition.questions.map((q) => toQuestionRow(q, id)), { onConflict: "edition_id,order_index" })
    .select("id, order_index");
  check(questionError, "Zapis pytań");
  const questionIds = new Map(
    ((questionData ?? []) as { id: string; order_index: number }[]).map((r) => [r.order_index, r.id]),
  );

  let answerCount = 0;
  for (const question of edition.questions) {
    const questionId = questionIds.get(question.orderIndex);
    if (!questionId) throw new Error(`Baza nie zwróciła id pytania ${question.orderIndex}`);

    const { regular, golden } = toAnswerBatches(question, questionId);
    for (const rows of [regular, golden]) {
      if (rows.length === 0) continue;
      const { error } = await db
        .from("nisza_answers")
        .upsert(rows, { onConflict: "question_id,canonical_name" });
      check(error, `Zapis odpowiedzi do pytania ${question.orderIndex}`);
      answerCount += rows.length;
    }
  }

  const { error: publishError } = await db
    .from("daily_editions")
    .update({ play_date: edition.dateKey, is_published: true })
    .eq("id", id);
  check(publishError, "Publikacja edycji");

  console.log(
    `✓ Edycja #${edition.editionNumber} (${edition.dateKey}) ${isNew ? "dodana" : "zaktualizowana"}: ` +
      `${edition.questions.length} pytań, ${answerCount} odpowiedzi`,
  );
}

async function main(): Promise<void> {
  const editions = prepareEditions(await readEditionFiles());
  const db = createSupabaseServerClient();
  for (const edition of editions) {
    try {
      await seedEdition(db, edition);
    } catch (error) {
      throw new Error(`Edycja #${edition.editionNumber}: ${(error as Error).message}`);
    }
  }
}

main().catch((error: unknown) => {
  console.error(`✗ Seed przerwany. ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
});
