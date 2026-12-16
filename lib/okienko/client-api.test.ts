import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { OkienkoTodayResponse } from "./api";
import { EMPTY_RESULT, loadOkienkoDay } from "./client-api";
import { createOkienkoGame } from "./game";

const SESSION_ID = "00000000-0000-4000-8000-000000000002";
const today: OkienkoTodayResponse = {
  editionId: "00000000-0000-4000-8000-000000000001",
  editionNumber: 1,
  dateKey: "2026-12-16",
  questions: [{ id: "q1", orderIndex: 1, prompt: "Ile?", unitLabel: "gole" }],
  totalPlayers: 3,
};

const fetchMock = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>();
/** Odpowiedzi API: edycja zawsze dostępna, postęp według `status` i `body`. */
const mockResult = (status: number, body: unknown) =>
  fetchMock.mockImplementation(async (url) =>
    url.endsWith("/today") ? Response.json(today) : Response.json(body, { status }),
  );

beforeEach(() => vi.stubGlobal("fetch", fetchMock));
afterEach(() => {
  vi.unstubAllGlobals();
  fetchMock.mockReset();
});

describe("loadOkienkoDay", () => {
  it("gracz znany z Niszy, ale bez gry w Okienko (404) → ekran startowy, nie błąd", async () => {
    mockResult(404, { error: "Nie ma takiej gry" });
    const day = await loadOkienkoDay(SESSION_ID);
    expect(day.result).toEqual(EMPTY_RESULT);
    expect(createOkienkoGame(day.today.questions, day.result).phase).toBe("intro");
  });

  it("ten sam gracz przy odpowiedzi 200 z pustą listą → też ekran startowy", async () => {
    mockResult(200, EMPTY_RESULT);
    const day = await loadOkienkoDay(SESSION_ID);
    expect(createOkienkoGame(day.today.questions, day.result).phase).toBe("intro");
  });

  it("pierwsza wizyta (bez id sesji) nie pyta o postęp", async () => {
    mockResult(500, {});
    expect((await loadOkienkoDay(null)).result).toEqual(EMPTY_RESULT);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("wysyła id edycji i sesji w treści, nie w adresie", async () => {
    mockResult(200, EMPTY_RESULT);
    await loadOkienkoDay(SESSION_ID);
    const [url, init] = fetchMock.mock.calls[1];
    expect(url).toBe("/api/okienko/result");
    expect(JSON.parse(init?.body as string)).toEqual({
      editionId: today.editionId,
      sessionId: SESSION_ID,
    });
  });

  it("awaria serwera nadal jest błędem: bez postępu nie wiadomo, od czego zacząć", async () => {
    mockResult(500, { error: "Błąd serwera" });
    await expect(loadOkienkoDay(SESSION_ID)).rejects.toThrow("HTTP 500");
  });

  it("404 z /today (brak edycji) to błąd", async () => {
    fetchMock.mockResolvedValue(Response.json({}, { status: 404 }));
    await expect(loadOkienkoDay(null)).rejects.toThrow("HTTP 404");
  });
});
