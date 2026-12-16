import { jsonNoStore, serverError } from "@/lib/api-response";
import { parseSubmitPayload, type NiszaSubmitResponse } from "@/lib/nisza/api";
import { verifySubmission } from "@/lib/nisza/live-stats";
import { loadLiveEdition, saveNiszaResult } from "@/lib/nisza/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { warsawDateKey } from "@/lib/time";

/**
 * Zapis ukończonej gry. Punkty liczy serwer, a ponowne wysłanie tej samej sesji niczego
 * nie zmienia. Przyjmuje też wcześniejsze edycje, więc gra dokończona po północy się liczy.
 */
export async function POST(request: Request): Promise<Response> {
  const payload = parseSubmitPayload(await request.json().catch(() => null));
  if (!payload) return jsonNoStore({ error: "Niepoprawne dane" }, 400);

  try {
    const db = createSupabaseServerClient();
    const target = { todayKey: warsawDateKey(new Date()), editionId: payload.editionId };

    const before = await loadLiveEdition(db, target);
    if (!before) return jsonNoStore({ error: "Nie ma takiej edycji" }, 404);

    const verified = verifySubmission(before.edition.questions, payload.rounds);
    if (!verified.ok) return jsonNoStore({ error: verified.error }, 400);

    const inserted = await saveNiszaResult(db, {
      editionId: payload.editionId,
      sessionId: payload.sessionId,
      ...verified,
    });

    // Ponowny odczyt: statystyki mają już zawierać ten wynik.
    const after = await loadLiveEdition(db, target);
    if (!after) throw new Error("Edycja zniknęła w trakcie zapisu");

    return jsonNoStore({
      inserted,
      totalPlayers: after.totalPlayers,
      histogramBuckets: after.edition.histogramBuckets,
      answerPercents: Object.fromEntries(
        after.edition.questions.flatMap((q) => q.answers.map((a) => [a.id, a.priorPercent])),
      ),
    } satisfies NiszaSubmitResponse);
  } catch (error) {
    return serverError("POST /api/nisza/submit", error);
  }
}
