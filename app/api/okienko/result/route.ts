import { jsonNoStore, serverError } from "@/lib/api-response";
import { parseResultPayload, type OkienkoResultResponse } from "@/lib/okienko/api";
import {
  fetchGames,
  fetchOwnGame,
  loadQuestions,
  toProgress,
  toRound,
} from "@/lib/okienko/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { warsawDateKey } from "@/lib/time";

/**
 * Dotychczasowe strzały gracza ze świeżymi statystykami, np. po odświeżeniu strony.
 * Odsłania wyłącznie pytania, na które ta sesja już odpowiedziała. POST zamiast GET,
 * żeby id sesji nie trafiało do adresów i logów.
 */
export async function POST(request: Request): Promise<Response> {
  const payload = parseResultPayload(await request.json().catch(() => null));
  if (!payload) return jsonNoStore({ error: "Niepoprawne dane" }, 400);

  try {
    const db = createSupabaseServerClient();
    const questions = await loadQuestions(db, {
      todayKey: warsawDateKey(new Date()),
      editionId: payload.editionId,
    });
    if (!questions) return jsonNoStore({ error: "Nie ma takiej edycji" }, 404);

    const game = await fetchOwnGame(db, payload);
    // Bez strzałów nie ma czego porównywać, więc nie pobieramy gier innych.
    const games = game.guesses.length > 0 ? await fetchGames(db, payload.editionId) : [];

    return jsonNoStore({
      rounds: questions.flatMap((question) => {
        const stored = game.guesses.find((g) => g.questionId === question.id);
        return stored ? [toRound(question, stored, games)] : [];
      }),
      ...toProgress(game, games),
    } satisfies OkienkoResultResponse);
  } catch (error) {
    return serverError("POST /api/okienko/result", error);
  }
}
