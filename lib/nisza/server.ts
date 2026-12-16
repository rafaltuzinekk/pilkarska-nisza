/**
 * Odczyt i zapis Niszy w Supabase dla Route Handlers /api/nisza/*.
 * Reguły i matematyka są w live-stats.ts; tu są tylko zapytania i mapowanie wierszy.
 */

import "server-only";
import type { createSupabaseServerClient } from "../supabase/server";
import { buildHistogramBuckets, smoothAnswerPercents, type VerifiedRound } from "./live-stats";
import {
  NISZA_QUESTION_COUNT,
  type NiszaEdition,
  type NiszaOrderIndex,
  type NiszaTier,
} from "./types";

type Db = ReturnType<typeof createSupabaseServerClient>;

interface AnswerRow {
  id: string;
  canonical_name: string;
  aliases: string[];
  tier: NiszaTier;
  points: number;
  is_golden: boolean;
  prior_percent: number;
  picks_count: number;
  note: string | null;
}

interface QuestionRow {
  id: string;
  order_index: NiszaOrderIndex;
  prompt_text: string;
  hint_category: string;
  nisza_answers: AnswerRow[];
}

interface EditionRow {
  id: string;
  edition_number: number;
  play_date: string;
  nisza_questions: QuestionRow[];
}

// „!inner” pomija edycje bez pytań Niszy (daily_editions jest wspólne dla 3 trybów).
const EDITION_COLUMNS = `
  id, edition_number, play_date,
  nisza_questions!inner (
    id, order_index, prompt_text, hint_category,
    nisza_answers (
      id, canonical_name, aliases, tier, points, is_golden, prior_percent, picks_count, note
    )
  )
`;

/** Supabase zwraca domyślnie najwyżej 1000 wierszy na zapytanie. */
const SCORES_PAGE_SIZE = 1000;

/** Zamienia błąd Supabase na wyjątek z informacją, który krok zawiódł. */
function check(error: { message: string } | null, step: string): void {
  if (error) throw new Error(`${step}: ${error.message}`);
}

/** Wszystkie wyniki edycji, pobierane stronami aż do pełnej liczby. */
async function fetchScores(db: Db, editionId: string): Promise<number[]> {
  const scores: number[] = [];
  for (;;) {
    const { data, error, count } = await db
      .from("nisza_submissions")
      .select("total_score", { count: "exact" })
      .eq("edition_id", editionId)
      // Od najstarszych: wynik zapisany w trakcie odczytu trafia na koniec i nie przesuwa stron.
      .order("created_at")
      .order("id")
      .range(scores.length, scores.length + SCORES_PAGE_SIZE - 1);
    check(error, "Odczyt wyników");

    const rows = (data ?? []) as { total_score: number }[];
    scores.push(...rows.map((r) => r.total_score));
    if (rows.length === 0 || scores.length >= (count ?? 0)) return scores;
  }
}

function toEdition(row: EditionRow, scores: readonly number[]): NiszaEdition {
  return {
    editionNumber: row.edition_number,
    dateKey: row.play_date,
    histogramBuckets: buildHistogramBuckets(scores),
    questions: [...row.nisza_questions]
      .sort((a, b) => a.order_index - b.order_index)
      .map((q) => {
        const percents = smoothAnswerPercents(
          q.nisza_answers.map((a) => ({
            id: a.id,
            priorPercent: a.prior_percent,
            picksCount: a.picks_count,
          })),
        );
        return {
          id: q.id,
          orderIndex: q.order_index,
          prompt: q.prompt_text,
          hintCategory: q.hint_category,
          answers: q.nisza_answers.map((a) => ({
            id: a.id,
            canonicalName: a.canonical_name,
            aliases: a.aliases,
            tier: a.tier,
            points: a.points,
            isGolden: a.is_golden,
            priorPercent: percents[a.id],
            ...(a.note === null ? {} : { note: a.note }),
          })),
        };
      }),
  };
}

export interface LiveEdition {
  editionId: string;
  edition: NiszaEdition;
  totalPlayers: number;
}

/**
 * Najnowsza opublikowana edycja z dnia `todayKey` lub wcześniejszego, z żywymi statystykami.
 * Gdy dzisiejszej jeszcze nie ma, jest to po prostu poprzednia. Z `editionId` zwraca dokładnie
 * tę edycję, o ile jest już dostępna dla graczy. `null`, gdy nic nie pasuje.
 */
export async function loadLiveEdition(
  db: Db,
  { todayKey, editionId }: { todayKey: string; editionId?: string },
): Promise<LiveEdition | null> {
  let query = db
    .from("daily_editions")
    .select(EDITION_COLUMNS)
    .eq("is_published", true)
    .lte("play_date", todayKey);
  if (editionId !== undefined) query = query.eq("id", editionId);

  const { data, error } = await query
    .order("play_date", { ascending: false })
    .limit(1)
    .maybeSingle();
  check(error, "Odczyt edycji");
  if (!data) return null;

  const row = data as unknown as EditionRow;
  if (row.nisza_questions.length !== NISZA_QUESTION_COUNT) {
    throw new Error(`Edycja #${row.edition_number} ma ${row.nisza_questions.length} pytań Niszy`);
  }
  const scores = await fetchScores(db, row.id);
  return { editionId: row.id, edition: toEdition(row, scores), totalPlayers: scores.length };
}

export interface ResultToSave {
  editionId: string;
  sessionId: string;
  totalScore: number;
  rounds: readonly VerifiedRound[];
  answerIds: readonly string[];
}

/** Zapis w jednej transakcji (migracja 002). `false`, gdy ta sesja ma już wynik tej edycji. */
export async function saveNiszaResult(db: Db, result: ResultToSave): Promise<boolean> {
  const { data, error } = await db.rpc("submit_nisza_result", {
    p_edition_id: result.editionId,
    p_session_id: result.sessionId,
    p_total_score: result.totalScore,
    p_answers_json: result.rounds,
    p_answer_ids: result.answerIds,
  });
  check(error, "Zapis wyniku");
  return data === true;
}

// ─── Odpowiedzi HTTP ──────────────────────────────────────────────────────────

/** JSON, którego nie wolno zapisać w żadnej pamięci podręcznej. */
export function jsonNoStore(body: unknown, status = 200): Response {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

/** 500 bez szczegółów dla gracza; przyczyna trafia tylko do logu serwera. */
export function serverError(where: string, error: unknown): Response {
  console.error(`[${where}]`, error instanceof Error ? error.message : error);
  return jsonNoStore({ error: "Błąd serwera" }, 500);
}
