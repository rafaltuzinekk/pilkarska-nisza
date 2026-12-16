/**
 * Odczyt i zapis W Okienko w Supabase dla Route Handlers /api/okienko/*.
 * Reguły i matematyka są w scoring.ts i stats.ts; tu są zapytania i składanie odpowiedzi.
 */

import "server-only";
import { check } from "../supabase/check";
import type { createSupabaseServerClient } from "../supabase/server";
import type { OkienkoProgress, OkienkoRound, OkienkoTodayResponse } from "./api";
import { scoreGuess } from "./scoring";
import { editionStats, isCompleted, questionStats } from "./stats";
import {
  OKIENKO_QUESTION_COUNT,
  ZONE_LABELS,
  type OkienkoOrderIndex,
  type OkienkoPublicQuestion,
  type OkienkoQuestion,
  type StoredGame,
  type StoredGuess,
} from "./types";

type Db = ReturnType<typeof createSupabaseServerClient>;

interface PublicQuestionRow {
  id: string;
  order_index: OkienkoOrderIndex;
  prompt_text: string;
  unit_label: string | null;
}

interface QuestionRow extends PublicQuestionRow {
  correct_value: number;
  source_note: string | null;
}

interface EditionRow<Q> {
  id: string;
  edition_number: number;
  play_date: string;
  okienko_questions: Q[];
}

interface GameRow {
  total_score: number;
  guesses_json: StoredGuess[];
}

// „!inner” pomija edycje bez pytań W Okienko (daily_editions jest wspólne dla 3 trybów).
// Osobna lista dla GET today: to, czego nie pobieramy z bazy, nie może wyciec do gracza.
const PUBLIC_COLUMNS = `
  id, edition_number, play_date,
  okienko_questions!inner ( id, order_index, prompt_text, unit_label )
`;
const FULL_COLUMNS = `
  id, edition_number, play_date,
  okienko_questions!inner ( id, order_index, prompt_text, unit_label, correct_value, source_note )
`;

/** Supabase zwraca domyślnie najwyżej 1000 wierszy na zapytanie. */
const GAMES_PAGE_SIZE = 1000;

/** Najnowsza opublikowana edycja do dnia `todayKey` włącznie albo dokładnie `editionId`. */
async function fetchEdition<Q extends PublicQuestionRow>(
  db: Db,
  columns: string,
  { todayKey, editionId }: { todayKey: string; editionId?: string },
): Promise<EditionRow<Q> | null> {
  let query = db
    .from("daily_editions")
    .select(columns)
    .eq("is_published", true)
    .lte("play_date", todayKey);
  if (editionId !== undefined) query = query.eq("id", editionId);

  const { data, error } = await query
    .order("play_date", { ascending: false })
    .limit(1)
    .maybeSingle();
  check(error, "Odczyt edycji");
  if (!data) return null;

  const row = data as unknown as EditionRow<Q>;
  if (row.okienko_questions.length !== OKIENKO_QUESTION_COUNT) {
    throw new Error(
      `Edycja #${row.edition_number} ma ${row.okienko_questions.length} pytań W Okienko`,
    );
  }
  const questions = [...row.okienko_questions].sort((a, b) => a.order_index - b.order_index);
  return { ...row, okienko_questions: questions };
}

function toPublicQuestion(row: PublicQuestionRow): OkienkoPublicQuestion {
  return {
    id: row.id,
    orderIndex: row.order_index,
    prompt: row.prompt_text,
    unitLabel: row.unit_label,
  };
}

/** Dzisiejsza edycja bez poprawnych wartości. `null`, gdy żadnej nie opublikowano. */
export async function loadTodayEdition(
  db: Db,
  todayKey: string,
): Promise<OkienkoTodayResponse | null> {
  const edition = await fetchEdition<PublicQuestionRow>(db, PUBLIC_COLUMNS, { todayKey });
  if (!edition) return null;

  const { count, error } = await db
    .from("okienko_guesses")
    .select("id", { count: "exact", head: true })
    .eq("edition_id", edition.id);
  check(error, "Odczyt liczby graczy");

  return {
    editionId: edition.id,
    editionNumber: edition.edition_number,
    dateKey: edition.play_date,
    questions: edition.okienko_questions.map(toPublicQuestion),
    totalPlayers: count ?? 0,
  };
}

/** Pytania edycji z poprawnymi wartościami. `null`, gdy edycja nie jest dostępna dla graczy. */
export async function loadQuestions(
  db: Db,
  target: { todayKey: string; editionId: string },
): Promise<OkienkoQuestion[] | null> {
  const edition = await fetchEdition<QuestionRow>(db, FULL_COLUMNS, target);
  if (!edition) return null;
  return edition.okienko_questions.map((row) => ({
    ...toPublicQuestion(row),
    correctValue: row.correct_value,
    note: row.source_note,
  }));
}

function toGame(row: GameRow): StoredGame {
  return { totalScore: row.total_score, guesses: row.guesses_json };
}

/** Gry wszystkich graczy edycji, pobierane stronami aż do pełnej liczby. */
export async function fetchGames(db: Db, editionId: string): Promise<StoredGame[]> {
  const games: StoredGame[] = [];
  for (;;) {
    const { data, error, count } = await db
      .from("okienko_guesses")
      .select("total_score, guesses_json", { count: "exact" })
      .eq("edition_id", editionId)
      // Od najstarszych: gra dodana w trakcie odczytu trafia na koniec i nie przesuwa stron.
      .order("created_at")
      .order("id")
      .range(games.length, games.length + GAMES_PAGE_SIZE - 1);
    check(error, "Odczyt strzałów");

    const rows = (data ?? []) as GameRow[];
    games.push(...rows.map(toGame));
    if (rows.length === 0 || games.length >= (count ?? 0)) return games;
  }
}

/** Dotychczasowa gra tej sesji; bez strzałów zwraca pustą grę. */
export async function fetchOwnGame(
  db: Db,
  { editionId, sessionId }: { editionId: string; sessionId: string },
): Promise<StoredGame> {
  const { data, error } = await db
    .from("okienko_guesses")
    .select("total_score, guesses_json")
    .eq("edition_id", editionId)
    .eq("session_id", sessionId)
    .maybeSingle();
  check(error, "Odczyt gry");
  return data ? toGame(data as GameRow) : { totalScore: 0, guesses: [] };
}

export interface GuessToSave {
  editionId: string;
  sessionId: string;
  questionId: string;
  guess: number;
  points: number;
}

/**
 * Atomowy zapis jednego strzału (migracja 003). Zwraca grę w stanie z bazy; gdy na to pytanie
 * był już strzał, `inserted` to `false`, a w `game` zostaje tamten pierwszy.
 */
export async function saveGuess(
  db: Db,
  guess: GuessToSave,
): Promise<{ inserted: boolean; game: StoredGame }> {
  const { data, error } = await db.rpc("submit_okienko_guess", {
    p_edition_id: guess.editionId,
    p_session_id: guess.sessionId,
    p_question_id: guess.questionId,
    p_guess: guess.guess,
    p_points: guess.points,
  });
  check(error, "Zapis strzału");
  const { inserted, totalScore, guesses } = data as { inserted: boolean } & StoredGame;
  return { inserted, game: { totalScore, guesses } };
}

// ─── Składanie odpowiedzi ─────────────────────────────────────────────────────

/** Odsłania wynik pytania. Wymaga zapisanego strzału, więc nie da się go podać zawczasu. */
export function toRound(
  question: OkienkoQuestion,
  stored: StoredGuess,
  games: readonly StoredGame[],
): OkienkoRound {
  const { difference, ratio, direction, zone } = scoreGuess(
    stored.guess,
    question.correctValue,
    question.unitLabel,
  );
  return {
    questionId: question.id,
    orderIndex: question.orderIndex,
    guess: stored.guess,
    correctValue: question.correctValue,
    difference,
    ratio,
    direction,
    points: stored.points,
    zone,
    zoneLabel: ZONE_LABELS[zone],
    note: question.note,
    stats: questionStats(question, games, stored.guess),
  };
}

export function toProgress(game: StoredGame, games: readonly StoredGame[]): OkienkoProgress {
  return {
    totalScore: game.totalScore,
    answeredCount: game.guesses.length,
    completed: isCompleted(game),
    editionStats: editionStats(game, games),
  };
}
