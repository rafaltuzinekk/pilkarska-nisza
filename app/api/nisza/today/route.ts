import { connection } from "next/server";
import type { NiszaTodayResponse } from "@/lib/nisza/api";
import { jsonNoStore, loadLiveEdition, serverError } from "@/lib/nisza/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { warsawDateKey } from "@/lib/time";

/** Dzisiejsza edycja Niszy (albo najnowsza wcześniejsza) z żywymi statystykami. */
export async function GET(): Promise<Response> {
  // Zatrzymuje prerender: build nie łączy się z bazą, a „dzisiaj” liczymy przy każdym zapytaniu.
  await connection();
  try {
    const live = await loadLiveEdition(createSupabaseServerClient(), {
      todayKey: warsawDateKey(new Date()),
    });
    if (!live) return jsonNoStore({ error: "Brak opublikowanej edycji" }, 404);
    return jsonNoStore(live satisfies NiszaTodayResponse);
  } catch (error) {
    return serverError("GET /api/nisza/today", error);
  }
}
