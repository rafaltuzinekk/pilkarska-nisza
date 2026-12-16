import { jsonNoStore, serverError } from "@/lib/api-response";
import { parseSubmitPayload, type OkienkoSubmitResponse } from "@/lib/okienko/api";
import { scoreGuess } from "@/lib/okienko/scoring";
import { fetchGames, loadQuestions, saveGuess, toProgress, toRound } from "@/lib/okienko/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { warsawDateKey } from "@/lib/time";

/**
 * Zapis jednego strzału i odsłonięcie wyniku tego pytania. Punkty liczy serwer. Ponowny strzał
 * na to samo pytanie niczego nie zmienia i zwraca pierwszy, więc nie da się go poprawić po
 * zobaczeniu odpowiedzi. Przyjmuje też wcześniejsze edycje (gra dokończona po północy).
 */
export async function POST(request: Request): Promise<Response> {
  const payload = parseSubmitPayload(await request.json().catch(() => null));
  if (!payload) return jsonNoStore({ error: "Niepoprawne dane" }, 400);

  try {
    const db = createSupabaseServerClient();
    const { editionId, sessionId, guessValue } = payload;

    const questions = await loadQuestions(db, { todayKey: warsawDateKey(new Date()), editionId });
    if (!questions) return jsonNoStore({ error: "Nie ma takiej edycji" }, 404);
    const question = questions.find((q) => q.id === payload.questionId);
    if (!question) return jsonNoStore({ error: "Pytanie spoza tej edycji" }, 400);

    const { points } = scoreGuess(guessValue, question.correctValue, question.unitLabel);
    const { inserted, game } = await saveGuess(db, {
      editionId,
      sessionId,
      questionId: question.id,
      guess: guessValue,
      points,
    });
    const stored = game.guesses.find((g) => g.questionId === question.id);
    if (!stored) throw new Error("Baza nie zwróciła zapisanego strzału");

    // Po zapisie, żeby statystyki obejmowały już ten strzał.
    const games = await fetchGames(db, editionId);
    return jsonNoStore({
      inserted,
      round: toRound(question, stored, games),
      ...toProgress(game, games),
    } satisfies OkienkoSubmitResponse);
  } catch (error) {
    return serverError("POST /api/okienko/submit", error);
  }
}
