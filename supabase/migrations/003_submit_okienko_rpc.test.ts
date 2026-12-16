import type { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import edition001 from "../../data/editions/okienko-001.json";
import { toQuestionRow } from "../../lib/okienko/seed";
import type { StoredGame } from "../../lib/okienko/types";
import { createTestDb, readMigration } from "./test-db";

let db: PGlite;
let editionId: string;
/** Id pytań badanej edycji w kolejności 1–5. */
let questionIds: string[];
let foreignQuestionId: string;

async function addEdition(number: number, date: string): Promise<string> {
  const { rows } = await db.query<{ id: string }>(
    "insert into daily_editions (edition_number, play_date, is_published) values ($1, $2, true) returning id",
    [number, date],
  );
  return rows[0].id;
}

/** To samo, co upsert w scripts/seed-okienko.ts. Zwraca id pytań w kolejności 1–5. */
async function upsertQuestions(edition: string): Promise<string[]> {
  for (const row of edition001.questions.map((q) => toQuestionRow(q, edition))) {
    await db.query(
      `insert into okienko_questions
         (edition_id, order_index, prompt_text, correct_value, unit_label, source_note)
       values ($1, $2, $3, $4, $5, $6)
       on conflict (edition_id, order_index) do update
       set prompt_text = excluded.prompt_text, correct_value = excluded.correct_value,
           unit_label = excluded.unit_label, source_note = excluded.source_note`,
      Object.values(row),
    );
  }
  const { rows } = await db.query<{ id: string }>(
    "select id from okienko_questions where edition_id = $1 order by order_index",
    [edition],
  );
  return rows.map((r) => r.id);
}

async function submit(session: string, questionId: string, guess: number, points: number) {
  const { rows } = await db.query<{ result: { inserted: boolean } & StoredGame }>(
    "select submit_okienko_guess($1, $2, $3, $4, $5) as result",
    [editionId, session, questionId, guess, points],
  );
  return rows[0].result;
}

async function savedGames(): Promise<unknown[]> {
  const { rows } = await db.query("select * from okienko_guesses order by session_id");
  return rows;
}

beforeAll(async () => {
  db = await createTestDb([
    "001_initial_schema.sql",
    "002_submit_nisza_rpc.sql",
    "003_submit_okienko_rpc.sql",
  ]);
  await db.exec(await readMigration("003_submit_okienko_rpc.sql")); // powtórka ma być nieszkodliwa

  editionId = await addEdition(1, "2026-12-16");
  questionIds = await upsertQuestions(editionId);
  [foreignQuestionId] = await upsertQuestions(await addEdition(2, "2026-12-17"));
  await db.exec("set role service_role");
}, 60_000);

afterAll(() => db?.close());

describe("submit_okienko_guess", () => {
  it("pierwszy strzał tworzy wiersz, kolejny dopisuje wpis i sumuje punkty", async () => {
    const first = { questionId: questionIds[0], orderIndex: 1, guess: 14, points: 89 };
    const second = { questionId: questionIds[1], orderIndex: 2, guess: 1966, points: 85 };
    expect(await submit("s1", questionIds[0], 14, 89)).toEqual({
      inserted: true,
      totalScore: 89,
      guesses: [first],
    });
    expect(await submit("s1", questionIds[1], 1966, 85)).toEqual({
      inserted: true,
      totalScore: 174,
      guesses: [first, second],
    });
    expect(await savedGames()).toHaveLength(1);
  });

  it("powtórka z poprawioną liczbą niczego nie zmienia i zwraca pierwszy strzał", async () => {
    const before = await savedGames();
    const result = await submit("s1", questionIds[0], 16, 100);
    expect(result).toMatchObject({ inserted: false, totalScore: 174 });
    expect(result.guesses.map((g) => g.guess)).toEqual([14, 1966]);
    expect(await savedGames()).toEqual(before);
  });

  it("zapisuje komplet 5 pytań, także duże liczby", async () => {
    await submit("s1", questionIds[2], 172, 100);
    await submit("s1", questionIds[3], 0, 0);
    const result = await submit("s1", questionIds[4], 1_000_000_000_000, 0);
    expect(result.totalScore).toBe(274);
    expect(result.guesses.map((g) => g.orderIndex)).toEqual([1, 2, 3, 4, 5]);
    expect(result.guesses[4].guess).toBe(1_000_000_000_000);
  });

  it("inna sesja ma osobny wiersz", async () => {
    expect((await submit("s2", questionIds[4], 5, 0)).guesses).toHaveLength(1);
    expect(await savedGames()).toHaveLength(2);
  });

  it("odrzuca pytanie z innej edycji, ujemny strzał i punkty poza zakresem", async () => {
    await expect(submit("s3", foreignQuestionId, 1, 1)).rejects.toThrow(/nie należy do tej edycji/);
    await expect(submit("s3", questionIds[0], -1, 1)).rejects.toThrow(/Niepoprawny strzał/);
    await expect(submit("s3", questionIds[0], 1, 101)).rejects.toThrow(/Punkty poza zakresem/);
    expect(await savedGames()).toHaveLength(2);
  });

  it("klient nie wywoła funkcji ani nie odczyta poprawnych wartości", async () => {
    for (const role of ["anon", "authenticated"]) {
      await db.exec(`set role ${role}`);
      await expect(submit("s3", questionIds[0], 1, 1)).rejects.toThrow(
        /permission denied for function/,
      );
      for (const column of ["correct_value", "prompt_text"]) {
        await expect(db.query(`select ${column} from okienko_questions`)).rejects.toThrow(
          /permission denied for table/,
        );
      }
      // Reszta publicznej treści działa jak dotąd.
      await expect(db.query("select * from daily_editions")).resolves.toBeDefined();
      await expect(db.query("select * from nisza_questions")).resolves.toBeDefined();
    }
    await db.exec("set role service_role");
  });
});

describe("ponowny zapis pytań (jak w seedzie)", () => {
  it("zachowuje id pytań, strzały graczy i dane Niszy we wspólnej edycji", async () => {
    await db.query(
      `insert into nisza_questions (edition_id, order_index, prompt_text, hint_category)
       values ($1, 1, 'Pytanie Niszy', 'Kluby')`,
      [editionId],
    );
    const snapshot = async () => ({
      games: await savedGames(),
      nisza: (await db.query("select * from nisza_questions")).rows,
      editions: (await db.query("select * from daily_editions order by edition_number")).rows,
    });
    const before = await snapshot();
    expect(await upsertQuestions(editionId)).toEqual(questionIds);
    expect(await snapshot()).toEqual(before);
  });
});
