import { connection } from "next/server";
import { jsonNoStore, serverError } from "@/lib/api-response";
import { loadTodayEdition } from "@/lib/okienko/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { warsawDateKey } from "@/lib/time";

/** Dzisiejsze pytania W Okienko (albo najnowsze wcześniejsze), bez poprawnych wartości. */
export async function GET(): Promise<Response> {
  // Zatrzymuje prerender: build nie łączy się z bazą, a „dzisiaj” liczymy przy każdym zapytaniu.
  await connection();
  try {
    const today = await loadTodayEdition(createSupabaseServerClient(), warsawDateKey(new Date()));
    if (!today) return jsonNoStore({ error: "Brak opublikowanej edycji" }, 404);
    return jsonNoStore(today);
  } catch (error) {
    return serverError("GET /api/okienko/today", error);
  }
}
