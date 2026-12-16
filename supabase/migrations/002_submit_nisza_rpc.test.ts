import type { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestDb, readMigration } from "./test-db";

let db: PGlite;
let editionId: string;
/** Po jednej odpowiedzi: dwie z badanej edycji, jedna z innej. */
let answers: { mine: string; second: string; foreign: string };

async function insertId(sql: string, params: unknown[]): Promise<string> {
  const { rows } = await db.query<{ id: string }>(`${sql} returning id`, params);
  return rows[0].id;
}

async function addEdition(number: number, date: string) {
  const edition = await insertId(
    "insert into daily_editions (edition_number, play_date, is_published) values ($1, $2, true)",
    [number, date],
  );
  const question = await insertId(
    "insert into nisza_questions (edition_id, order_index, prompt_text, hint_category) values ($1, 1, 'P', 'K')",
    [edition],
  );
  const addAnswer = (name: string) =>
    insertId(
      `insert into nisza_answers (question_id, canonical_name, tier, points, prior_percent)
       values ($1, $2, 'TRYBUNA', 10, 20)`,
      [question, name],
    );
  return { edition, addAnswer };
}

async function submit(session: string, answerIds: string[]): Promise<boolean> {
  const { rows } = await db.query<{ inserted: boolean }>(
    "select submit_nisza_result($1, $2, 20::smallint, '[]'::jsonb, $3::uuid[]) as inserted",
    [editionId, session, answerIds],
  );
  return rows[0].inserted;
}

async function picks(id: string): Promise<number> {
  const { rows } = await db.query<{ picks_count: number }>(
    "select picks_count from nisza_answers where id = $1",
    [id],
  );
  return rows[0].picks_count;
}

beforeAll(async () => {
  db = await createTestDb(["001_initial_schema.sql", "002_submit_nisza_rpc.sql"]);
  await db.exec(await readMigration("002_submit_nisza_rpc.sql")); // powtórka ma być nieszkodliwa

  const first = await addEdition(1, "2026-12-16");
  const other = await addEdition(2, "2026-12-17");
  editionId = first.edition;
  answers = {
    mine: await first.addAnswer("A"),
    second: await first.addAnswer("B"),
    foreign: await other.addAnswer("C"),
  };
  await db.exec("set role service_role");
}, 60_000);

afterAll(() => db?.close());

describe("submit_nisza_result", () => {
  it("nowy wynik: zapisuje wiersz i dolicza wybory tylko z tej edycji", async () => {
    expect(await submit("s1", [answers.mine, answers.second, answers.foreign])).toBe(true);
    expect(await picks(answers.mine)).toBe(1);
    expect(await picks(answers.second)).toBe(1);
    expect(await picks(answers.foreign)).toBe(0);
  });

  it("duplikat: false i żadnych zmian", async () => {
    expect(await submit("s1", [answers.mine])).toBe(false);
    expect(await picks(answers.mine)).toBe(1);
    const { rows } = await db.query("select 1 from nisza_submissions");
    expect(rows).toHaveLength(1);
  });

  it("gra bez żadnej odpowiedzi też się zapisuje", async () => {
    expect(await submit("s2", [])).toBe(true);
    expect(await picks(answers.mine)).toBe(1);
  });

  it("anon i authenticated nie mogą jej wywołać", async () => {
    for (const role of ["anon", "authenticated"]) {
      await db.exec(`set role ${role}`);
      await expect(submit("s3", [])).rejects.toThrow(/permission denied for function/);
    }
    await db.exec("set role service_role");
  });
});
