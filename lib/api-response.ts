/** Odpowiedzi HTTP wspólne dla Route Handlers wszystkich trybów gry. */

/** JSON, którego nie wolno zapisać w żadnej pamięci podręcznej. */
export function jsonNoStore(body: unknown, status = 200): Response {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

/** 500 bez szczegółów dla gracza; przyczyna trafia tylko do logu serwera. */
export function serverError(where: string, error: unknown): Response {
  console.error(`[${where}]`, error instanceof Error ? error.message : error);
  return jsonNoStore({ error: "Błąd serwera" }, 500);
}
