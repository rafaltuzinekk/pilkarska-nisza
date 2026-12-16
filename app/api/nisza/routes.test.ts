import { beforeEach, describe, expect, it, vi } from "vitest";
import { parseSubmitPayload } from "@/lib/nisza/api";
import { getNiszaEdition } from "@/lib/nisza/edition";

/** Atrapa Supabase: zapamiętuje zapytania, a „baza” to zwykłe zmienne. */
const fake = vi.hoisted(() => ({
  edition: null as unknown,
  scores: [] as number[],
  filters: [] as unknown[][],
  rpc: vi.fn(),
  dbError: null as { message: string } | null,
}));

vi.mock("server-only", () => ({}));
vi.mock("next/server", () => ({ connection: async () => {} }));
vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: () => ({
    rpc: fake.rpc,
    from: (table: string) => {
      let range: [number, number] = [0, 0];
      const query = {
        select: () => query,
        order: () => query,
        limit: () => query,
        eq: (...args: unknown[]) => (fake.filters.push([table, "eq", ...args]), query),
        lte: (...args: unknown[]) => (fake.filters.push([table, "lte", ...args]), query),
        range: (from: number, to: number) => ((range = [from, to]), query),
        maybeSingle: async () => ({ data: fake.edition, error: fake.dbError }),
        then: (resolve: (value: unknown) => void) =>
          resolve({
            data: fake.scores.slice(range[0], range[1] + 1).map((total_score) => ({ total_score })),
            error: null,
            count: fake.scores.length,
          }),
      };
      return query;
    },
  }),
}));

const { GET } = await import("./today/route");
const { POST } = await import("./submit/route");

const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const EDITION_ID = uuid(1);
const SESSION_ID = uuid(2);

/** Paczka JSON w kształcie wierszy z bazy, z pytaniami w odwrotnej kolejności. */
const rows = {
  id: EDITION_ID,
  edition_number: 1,
  play_date: "2026-12-16",
  nisza_questions: getNiszaEdition()
    .questions.map((q) => ({
      id: uuid(q.orderIndex * 1000),
      order_index: q.orderIndex,
      prompt_text: q.prompt,
      hint_category: q.hintCategory,
      nisza_answers: q.answers.map((a, i) => ({
        id: uuid(q.orderIndex * 1000 + i + 1),
        canonical_name: a.canonicalName,
        aliases: a.aliases,
        tier: a.tier,
        points: a.points,
        is_golden: a.isGolden,
        prior_percent: a.priorPercent,
        picks_count: 0,
        note: a.note ?? null,
      })),
    }))
    .reverse(),
};
const goldenRounds = rows.nisza_questions.map((q) => ({
  questionId: q.id,
  answerId: q.nisza_answers.find((a) => a.is_golden)!.id,
}));
const payload = { editionId: EDITION_ID, sessionId: SESSION_ID, rounds: goldenRounds };

const post = (body: unknown) =>
  POST(
    new Request("http://localhost/api/nisza/submit", {
      method: "POST",
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
  );

beforeEach(() => {
  fake.edition = structuredClone(rows);
  fake.scores = [];
  fake.filters = [];
  fake.dbError = null;
  fake.rpc.mockReset().mockResolvedValue({ data: true, error: null });
});

describe("GET /api/nisza/today", () => {
  it("zwraca edycję z posortowanymi pytaniami i żywym histogramem, bez pamięci podręcznej", async () => {
    fake.scores = [0, 100, 500];
    const response = await GET();
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("no-store");

    const body = await response.json();
    expect(body).toMatchObject({ editionId: EDITION_ID, totalPlayers: 3 });
    expect(body.edition).toMatchObject({ editionNumber: 1, dateKey: "2026-12-16" });
    expect(body.edition.questions.map((q: { orderIndex: number }) => q.orderIndex)).toEqual([1, 2, 3, 4, 5]);
    expect(body.edition.histogramBuckets.map((b: { players: number }) => b.players)).toEqual(
      Array.from({ length: 20 }, (_, i) => ([0, 4, 19].includes(i) ? 1 : 0)),
    );
    expect(JSON.stringify(body)).not.toContain("picks");
  });

  it("pyta tylko o opublikowane edycje z dniem najpóźniej dzisiejszym w Polsce", async () => {
    vi.useFakeTimers({ now: new Date("2026-12-16T23:30:00Z"), toFake: ["Date"] });
    await GET();
    vi.useRealTimers();
    expect(fake.filters).toEqual(
      expect.arrayContaining([
        ["daily_editions", "eq", "is_published", true],
        ["daily_editions", "lte", "play_date", "2026-12-17"],
      ]),
    );
  });

  it("liczy wszystkich graczy także powyżej limitu 1000 wierszy", async () => {
    fake.scores = Array.from({ length: 2345 }, () => 55);
    const body = await (await GET()).json();
    expect(body.totalPlayers).toBe(2345);
    expect(body.edition.histogramBuckets[2].players).toBe(2345);
  });

  it("brak edycji → 404, błąd bazy → 500 bez szczegółów", async () => {
    fake.edition = null;
    expect((await GET()).status).toBe(404);

    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    fake.dbError = { message: "tajny szczegół" };
    const response = await GET();
    expect(response.status).toBe(500);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(await response.text()).not.toContain("tajny");
    expect(log).toHaveBeenCalled();
    log.mockRestore();
  });
});

describe("POST /api/nisza/submit", () => {
  it("liczy punkty po swojej stronie i zwraca statystyki po zapisie", async () => {
    fake.rpc.mockImplementation(async () => {
      fake.scores.push(500);
      return { data: true, error: null };
    });
    const response = await post({ ...payload, totalScore: 1 });
    expect(response.status).toBe(200);
    expect(fake.rpc).toHaveBeenCalledExactlyOnceWith(
      "submit_nisza_result",
      expect.objectContaining({
        p_edition_id: EDITION_ID,
        p_session_id: SESSION_ID,
        p_total_score: 500,
        p_answer_ids: [...goldenRounds].reverse().map((r) => r.answerId),
      }),
    );
    const body = await response.json();
    expect(body).toMatchObject({ inserted: true, totalPlayers: 1 });
    expect(body.histogramBuckets[19].players).toBe(1);
    expect(Object.keys(body.answerPercents)).toHaveLength(
      rows.nisza_questions.reduce((sum, q) => sum + q.nisza_answers.length, 0),
    );
  });

  it("duplikat też dostaje statystyki, z inserted: false", async () => {
    fake.rpc.mockResolvedValue({ data: false, error: null });
    const response = await post(payload);
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ inserted: false });
  });

  it("niepoprawne dane → 400 bez zapisu", async () => {
    const swapped = goldenRounds.map((r, i) =>
      i === 0 ? { ...r, answerId: goldenRounds[1].answerId } : r,
    );
    for (const body of ["{zły json", { ...payload, rounds: swapped }]) {
      expect((await post(body)).status).toBe(400);
    }
    expect(fake.rpc).not.toHaveBeenCalled();
  });

  it("nieznana edycja → 404, błąd zapisu → 500", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    fake.rpc.mockResolvedValue({ data: null, error: { message: "brak funkcji" } });
    expect((await post(payload)).status).toBe(500);
    fake.edition = null;
    expect((await post(payload)).status).toBe(404);
    log.mockRestore();
  });
});

describe("parseSubmitPayload", () => {
  it("przepuszcza poprawne dane i pomija nadmiarowe pola", () => {
    const rounds = goldenRounds.map((r) => ({ ...r, points: 100 }));
    expect(parseSubmitPayload({ ...payload, rounds, totalScore: 500 })).toEqual(payload);
  });

  it("odrzuca zły kształt", () => {
    const bad = [
      null,
      [],
      { ...payload, editionId: "1" },
      { ...payload, sessionId: "" },
      { ...payload, rounds: goldenRounds.slice(1) },
      { ...payload, rounds: [null, ...goldenRounds.slice(1)] },
      { ...payload, rounds: [{ questionId: "q1", answerId: null }, ...goldenRounds.slice(1)] },
      { ...payload, rounds: [{ questionId: uuid(9) }, ...goldenRounds.slice(1)] },
    ];
    for (const value of bad) expect(parseSubmitPayload(value)).toBeNull();
  });
});
