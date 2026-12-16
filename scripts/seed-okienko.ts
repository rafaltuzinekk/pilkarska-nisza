/**
 * Seed W Okienko: wczytuje data/editions/okienko-*.json i zapisuje pytania w Supabase.
 * Uruchomienie: npm run db:seed:okienko (najpierw migracja 003)
 *
 * Można go powtarzać bez szkody. Korzysta ze wspólnego wiersza daily_editions, ale istniejącego
 * nie zmienia; nie dotyka tabel Niszy ani strzałów w okienko_guesses.
 */

import {
  findScoringChanges,
  prepareEditions,
  toQuestionRow,
  type ExistingQuestion,
  type OkienkoFileEdition,
} from "../lib/okienko/seed";
import { check } from "../lib/supabase/check";
import { createSupabaseServerClient } from "../lib/supabase/server";
import { readEditionFiles } from "./read-editions";

type Db = ReturnType<typeof createSupabaseServerClient>;

interface EditionRow {
  id: string;
  edition_number: number;
  play_date: string;
  is_published: boolean;
}

/** Wspólny wiersz edycji albo null. Numer i data muszą wskazywać ten sam wiersz. */
async function findEdition(db: Db, edition: OkienkoFileEdition): Promise<EditionRow | null> {
  const { data, error } = await db
    .from("daily_editions")
    .select("id, edition_number, play_date, is_published")
    .or(`edition_number.eq.${edition.editionNumber},play_date.eq.${edition.dateKey}`);
  check(error, "Odczyt edycji");

  const rows = (data ?? []) as EditionRow[];
  const other = rows.find(
    (r) => r.edition_number !== edition.editionNumber || r.play_date !== edition.dateKey,
  );
  if (other) {
    throw new Error(
      `W bazie jest już edycja #${other.edition_number} z datą ${other.play_date}, ` +
        `a plik podaje #${edition.editionNumber} z datą ${edition.dateKey}`,
    );
  }
  return rows[0] ?? null;
}

async function createEdition(db: Db, edition: OkienkoFileEdition): Promise<string> {
  // Od razu opublikowana: API pomija edycje bez pytań danego trybu, a wszystkie pytania
  // zapisuje jedno polecenie, więc gracze nie zobaczą niepełnej edycji.
  const { data, error } = await db
    .from("daily_editions")
    .insert({
      edition_number: edition.editionNumber,
      play_date: edition.dateKey,
      is_published: true,
    })
    .select("id")
    .single();
  check(error, "Utworzenie edycji");
  return (data as { id: string }).id;
}

/** Przerywa, gdy plik zmienia punktację edycji, w którą ktoś już grał. */
async function assertScoringUnchanged(
  db: Db,
  edition: OkienkoFileEdition,
  editionId: string,
): Promise<void> {
  const { data, error } = await db
    .from("okienko_questions")
    .select("order_index, correct_value, unit_label")
    .eq("edition_id", editionId);
  check(error, "Odczyt istniejących pytań");
  const changes = findScoringChanges((data ?? []) as ExistingQuestion[], edition.questions);
  if (changes.length === 0) return;

  const { count, error: countError } = await db
    .from("okienko_guesses")
    .select("id", { count: "exact", head: true })
    .eq("edition_id", editionId);
  check(countError, "Odczyt liczby graczy");
  if (!count) return;

  throw new Error(
    `Gracze oddali już strzały (liczba gier: ${count}), a plik zmienia punktację:\n` +
      changes.map((c) => `  - ${c}`).join("\n") +
      "\nZapisane punkty przestałyby się zgadzać. Przywróć poprzednie wartości w JSON.",
  );
}

async function seedEdition(db: Db, edition: OkienkoFileEdition): Promise<void> {
  const existing = await findEdition(db, edition);
  if (existing) await assertScoringUnchanged(db, edition, existing.id);
  const editionId = existing?.id ?? (await createEdition(db, edition));

  const { error } = await db.from("okienko_questions").upsert(
    edition.questions.map((q) => toQuestionRow(q, editionId)),
    { onConflict: "edition_id,order_index" },
  );
  check(error, "Zapis pytań");

  console.log(
    `✓ W Okienko #${edition.editionNumber} (${edition.dateKey}): ` +
      `${edition.questions.length} pytań, ${existing ? "istniejący" : "nowy"} wiersz edycji`,
  );
  if (existing && !existing.is_published) {
    console.warn("! Ta edycja nie jest opublikowana, więc gracze jej nie zobaczą.");
  }
}

async function main(): Promise<void> {
  const editions = prepareEditions(await readEditionFiles("okienko-"));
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
