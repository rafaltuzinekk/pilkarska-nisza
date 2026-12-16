import { beforeEach, describe, expect, it, vi } from "vitest";
import edition001 from "@/data/editions/okienko-001.json";
import { parseResultPayload, parseSubmitPayload } from "@/lib/okienko/api";
import type { StoredGuess } from "@/lib/okienko/types";

interface GameRow {
  session_id: string;
  total_score: number;
  guesses_json: StoredGuess[];
}

/** Atrapa Supabase: zapamiętuje zapytania, a „baza” to zwykłe zmienne. */
const fake = vi.hoisted(() => ({
  edition: null as unknown,
  games: [] as GameRow[],
  filters: [] as unknown[][],
  selects: [] as string[],
  rpc: vi.fn(),
  dbError: null as { message: string } | null,
}));

vi.mock("server-only", () => ({}));
vi.mock("next/server", () => ({ connection: async () => {} }));
vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: () => ({
    rpc: fake.rpc,
    from: (table: string) => {
      let range: [number, number] = [0, 999];
      let session: unknown;
      const query = {
        select: (columns: string) => (fake.selects.push(columns), query),
        order: () => query,
        limit: () => query,
        eq: (column: string, value: unknown) => {
          fake.filters.push([table, "eq", column, value]);
          if (column === "session_id") session = value;
          return query;
        },
        lte: (...args: unknown[]) => (fake.filters.push([table, "lte", ...args]), query),
        range: (from: number, to: number) => ((range = [from, to]), query),
        maybeSingle: async () => ({
          data:
            table === "daily_editions"
              ? fake.edition
              : (fake.games.find((g) => g.session_id === session) ?? null),
          error: fake.dbError,
        }),
        then: (resolve: (value: unknown) => void) =>
          resolve({
            data: fake.games.slice(range[0], range[1] + 1),
            error: null,
            count: fake.games.length,
          }),
      };
      return query;
    },
  }),
}));

const { GET } = await import("./today/route");
const { POST: submitRoute } = await import("./submit/route");
const { POST: resultRoute } = await import("./result/route");

const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const EDITION_ID = uuid(1);
const SESSION_ID = uuid(2);
const questionId = (orderIndex: number) => uuid(100 + orderIndex);
const { questions } = edition001;

/** Plik Edycji #1 w kształcie wierszy z bazy, z pytaniami w odwrotnej kolejności. */
const editionRow = {
  id: EDITION_ID,
  edition_number: 1,
  play_date: "2026-12-16",
  okienko_questions: questions
    .map((q) => ({
      id: questionId(q.orderIndex),
      order_index: q.orderIndex,
      prompt_text: q.prompt,
      unit_label: q.unitLabel,
      correct_value: q.correctValue,
      source_note: q.note,
    }))
    .reverse(),
};

const stored = (orderIndex: number, guess: number, points: number): StoredGuess => ({
  questionId: questionId(orderIndex),
  orderIndex,
  guess,
  points,
});
const addGame = (sessionId: string, guesses: StoredGuess[]) =>
  fake.games.push({
    session_id: sessionId,
    total_score: guesses.reduce((sum, g) => sum + g.points, 0),
    guesses_json: guesses,
  });
/** Ukończona gra: 5 odpowiedzi po `points` punktów. */
const fullGame = (points: number) => [1, 2, 3, 4, 5].map((i) => stored(i, 1, points));

/** To samo, co robi funkcja SQL z migracji 003 (sprawdzona osobno na PGlite). */
async function fakeSubmitRpc(_name: string, args: Record<string, unknown>) {
  let game = fake.games.find((g) => g.session_id === args.p_session_id);
  if (!game) {
    game = { session_id: args.p_session_id as string, total_score: 0, guesses_json: [] };
    fake.games.push(game);
  }
  const inserted = !game.guesses_json.some((g) => g.questionId === args.p_question_id);
  if (inserted) {
    game.guesses_json.push({
      questionId: args.p_question_id as string,
      orderIndex: Number((args.p_question_id as string).slice(-1)),
      guess: args.p_guess as number,
      points: args.p_points as number,
    });
    game.total_score += args.p_points as number;
  }
  const data = { inserted, totalScore: game.total_score, guesses: game.guesses_json };
  return { data: structuredClone(data), error: null };
}

const request = (body: unknown) =>
  new Request("http://localhost/api/okienko", {
    method: "POST",
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
const target = { editionId: EDITION_ID, sessionId: SESSION_ID };
const submit = (orderIndex: number, guessValue: unknown, extra: object = {}) =>
  submitRoute(request({ ...target, questionId: questionId(orderIndex), guessValue, ...extra }));
const result = (body: unknown = target) => resultRoute(request(body));

/** Żadna ciekawostka ani pole z odpowiedzią dla pytań spoza `answered`. */
function expectHidden(text: string, answered: number[] = []) {
  for (const q of questions) {
    if (answered.includes(q.orderIndex)) continue;
    expect(text).not.toContain(q.note);
    expect(text).not.toContain(`"correctValue":${q.correctValue}`);
  }
}

beforeEach(() => {
  fake.edition = structuredClone(editionRow);
  fake.games = [];
  fake.filters = [];
  fake.selects = [];
  fake.dbError = null;
  fake.rpc.mockReset().mockImplementation(fakeSubmitRpc);
});

describe("GET /api/okienko/today", () => {
  it("zwraca posortowane pytania i liczbę graczy, bez pamięci podręcznej", async () => {
    addGame(uuid(50), [stored(1, 10, 50)]);
    addGame(uuid(51), fullGame(20));
    const response = await GET();
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(await response.json()).toEqual({
      editionId: EDITION_ID,
      editionNumber: 1,
      dateKey: "2026-12-16",
      totalPlayers: 2,
      questions: questions.map((q) => ({
        id: questionId(q.orderIndex),
        orderIndex: q.orderIndex,
        prompt: q.prompt,
        unitLabel: q.unitLabel,
      })),
    });
  });

  it("nie ujawnia odpowiedzi i nawet nie pobiera ich z bazy", async () => {
    const text = await (await GET()).text();
    expectHidden(text);
    expect(text).not.toMatch(/correct|note/i);
    expect(fake.selects.join()).not.toMatch(/correct_value|source_note|\*/);
    expect(fake.selects[0]).toContain("okienko_questions!inner");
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

  it("brak edycji → 404, błąd bazy lub niepełna edycja → 500 bez szczegółów", async () => {
    fake.edition = null;
    expect((await GET()).status).toBe(404);

    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    fake.edition = { ...editionRow, okienko_questions: editionRow.okienko_questions.slice(1) };
    expect((await GET()).status).toBe(500);
    fake.dbError = { message: "tajny szczegół" };
    const response = await GET();
    expect(response.status).toBe(500);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(await response.text()).not.toContain("tajny");
    log.mockRestore();
  });
});

describe("POST /api/okienko/submit", () => {
  it("liczy punkty na serwerze i odsłania tylko to jedno pytanie", async () => {
    addGame(uuid(50), [stored(1, 32, 49)]);
    const response = await submit(1, 8, { points: 100 });
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(fake.rpc).toHaveBeenCalledExactlyOnceWith("submit_okienko_guess", {
      p_edition_id: EDITION_ID,
      p_session_id: SESSION_ID,
      p_question_id: questionId(1),
      p_guess: 8,
      p_points: 49,
    });

    const text = await response.text();
    expectHidden(text, [1]);
    expect(JSON.parse(text)).toMatchObject({
      inserted: true,
      totalScore: 49,
      answeredCount: 1,
      completed: false,
      editionStats: null,
      round: {
        questionId: questionId(1),
        orderIndex: 1,
        guess: 8,
        correctValue: 16,
        difference: -8,
        ratio: 0.5,
        direction: "low",
        points: 49,
        zone: "OBOK_SLUPKA",
        zoneLabel: "Obok słupka",
        note: questions[0].note,
        stats: { players: 2, median: 20, average: 20, percentile: 50 },
      },
    });
  });

  it("pytanie o rok: różnica w latach, bez krotności", async () => {
    const body = await (await submit(2, 1973)).json();
    expect(body.round).toMatchObject({ difference: 3, ratio: null, direction: "high", points: 88 });
  });

  it("drugi strzał na to samo pytanie zwraca pierwszy i nie zmienia punktów", async () => {
    await submit(1, 8);
    const body = await (await submit(1, 16)).json();
    expect(body).toMatchObject({
      inserted: false,
      totalScore: 49,
      answeredCount: 1,
      round: { guess: 8, points: 49, direction: "low" },
    });
  });

  it("statystyki edycji pojawiają się dopiero po 5. pytaniu i tylko z ukończonych gier", async () => {
    addGame(uuid(50), fullGame(10));
    addGame(uuid(51), [stored(1, 16, 100)]);
    for (const q of questions.slice(0, 4)) {
      const body = await (await submit(q.orderIndex, q.correctValue)).json();
      expect(body).toMatchObject({ completed: false, editionStats: null });
    }
    expect(await (await submit(5, 1440896)).json()).toMatchObject({
      totalScore: 500,
      answeredCount: 5,
      completed: true,
      editionStats: { players: 2, percentile: 99 },
    });
  });

  it("liczy graczy także powyżej limitu 1000 wierszy", async () => {
    for (let i = 0; i < 2344; i++) addGame(uuid(1000 + i), [stored(1, 32, 49)]);
    const { round } = await (await submit(1, 16)).json();
    expect(round.stats).toMatchObject({ players: 2345, median: 32, percentile: 99 });
  });

  it("niepoprawne dane → 400 bez zapisu", async () => {
    const bad = ["16", null, -1, 1.5, 1e13, undefined];
    for (const guess of bad) expect((await submit(1, guess)).status).toBe(400);
    expect((await submit(9, 16)).status).toBe(400); // pytanie spoza edycji
    expect((await submitRoute(request("{zły json"))).status).toBe(400);
    expect(fake.rpc).not.toHaveBeenCalled();
  });

  it("niedostępna edycja → 404, błąd zapisu → 500", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    fake.rpc.mockResolvedValue({ data: null, error: { message: "brak funkcji" } });
    const response = await submit(1, 16);
    expect(response.status).toBe(500);
    expectHidden(await response.text());
    fake.edition = null;
    expect((await submit(1, 16)).status).toBe(404);
    log.mockRestore();
  });
});

describe("POST /api/okienko/result", () => {
  it("nowy gracz: pusta gra, żadnych odpowiedzi", async () => {
    addGame(uuid(50), fullGame(10));
    const response = await result();
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(await response.json()).toEqual({
      rounds: [],
      totalScore: 0,
      answeredCount: 0,
      completed: false,
      editionStats: null,
    });
  });

  it("wznowienie po 2 strzałach: ten sam wynik co po strzale, reszta ukryta", async () => {
    const second = await (await submit(2, 1966)).json();
    const first = await (await submit(1, 8)).json();
    const text = await (await result()).text();
    expectHidden(text, [1, 2]);
    expect(JSON.parse(text)).toEqual({
      rounds: [first.round, second.round],
      totalScore: first.totalScore,
      answeredCount: 2,
      completed: false,
      editionStats: null,
    });
  });

  it("pokazuje świeże statystyki, gdy doszli nowi gracze", async () => {
    await submit(1, 16);
    addGame(uuid(50), [stored(1, 160, 0)]);
    const { rounds } = await (await result()).json();
    expect(rounds[0].stats).toMatchObject({ players: 2, percentile: 99 });
  });

  it("ukończona gra ma statystyki edycji", async () => {
    addGame(SESSION_ID, fullGame(60));
    addGame(uuid(50), fullGame(80));
    expect(await (await result()).json()).toMatchObject({
      totalScore: 300,
      completed: true,
      editionStats: { players: 2, percentile: 0 },
    });
  });

  it("złe dane → 400, niedostępna edycja → 404, błąd bazy → 500", async () => {
    expect((await result({ editionId: EDITION_ID })).status).toBe(400);
    expect((await result("{zły json")).status).toBe(400);
    fake.edition = null;
    expect((await result()).status).toBe(404);
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    fake.dbError = { message: "tajny szczegół" };
    expect((await result()).status).toBe(500);
    log.mockRestore();
  });
});

describe("parsery zapytań", () => {
  const payload = { ...target, questionId: questionId(1), guessValue: 0 };

  it("przepuszczają poprawne dane i pomijają nadmiarowe pola", () => {
    expect(parseSubmitPayload({ ...payload, points: 100 })).toEqual(payload);
    expect(parseResultPayload({ ...payload })).toEqual(target);
  });

  it("odrzucają zły kształt", () => {
    const bad = [null, [], "x", { ...payload, editionId: "1" }, { ...payload, sessionId: "" }];
    for (const value of bad) {
      expect(parseSubmitPayload(value)).toBeNull();
      expect(parseResultPayload(value)).toBeNull();
    }
    expect(parseSubmitPayload({ ...payload, questionId: "q1" })).toBeNull();
  });
});
