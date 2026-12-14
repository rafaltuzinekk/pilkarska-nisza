import { afterEach, describe, expect, it, vi } from "vitest";
import {
  PROGRESS_EVENT,
  STORAGE_KEY,
  clearDayResult,
  completedFlags,
  computeGameStats,
  computeStreak,
  emptyProgress,
  getDayResult,
  parseProgress,
  playedDateKeys,
  readProgress,
  saveDayResult,
  serializeProgress,
  subscribeProgress,
  withDayResult,
  withoutDayResult,
  type DayResult,
  type Progress,
} from "./storage";

const result = (score: number, maxScore = 500): DayResult => ({
  completedAt: "2026-12-14T18:00:00.000Z",
  score,
  maxScore,
});

function progressWith(entries: [Parameters<typeof withDayResult>[1], string, number][]): Progress {
  return entries.reduce<Progress>(
    (p, [gameId, key, score]) => withDayResult(p, gameId, key, result(score)),
    emptyProgress(),
  );
}

describe("parseProgress", () => {
  it("brak danych lub uszkodzony JSON → pusty postęp", () => {
    expect(parseProgress(null)).toEqual(emptyProgress());
    expect(parseProgress("")).toEqual(emptyProgress());
    expect(parseProgress("{nie-json")).toEqual(emptyProgress());
    expect(parseProgress("[]")).toEqual(emptyProgress());
  });

  it("nieznana wersja → pusty postęp", () => {
    expect(parseProgress(JSON.stringify({ version: 99, games: {} }))).toEqual(emptyProgress());
  });

  it("odrzuca wadliwe wpisy, zachowując poprawne", () => {
    const raw = JSON.stringify({
      version: 1,
      games: {
        nisza: {
          "2026-12-14": { completedAt: "2026-12-14T18:00:00Z", score: 120, maxScore: 500 },
          "2026-02-30": { completedAt: "2026-02-28T18:00:00Z", score: 1, maxScore: 500 },
          "2026-12-13": { completedAt: "2026-12-13T18:00:00Z", score: "dużo", maxScore: 500 },
          "2026-12-12": { score: 10, maxScore: 500 },
        },
        tetris: { "2026-12-14": { completedAt: "2026-12-14T18:00:00Z", score: 1, maxScore: 1 } },
        "w-okienko": "zepsute",
      },
    });
    const progress = parseProgress(raw);
    expect(Object.keys(progress.games)).toEqual(["nisza"]);
    expect(Object.keys(progress.games.nisza!)).toEqual(["2026-12-14"]);
  });

  it("zachowuje obiekt details (np. 5 rund Niszy)", () => {
    const details = { rounds: [{ answer: "Lewandowski", points: 30 }] };
    const raw = serializeProgress(
      withDayResult(emptyProgress(), "nisza", "2026-12-14", { ...result(30), details }),
    );
    expect(getDayResult(parseProgress(raw), "nisza", "2026-12-14")?.details).toEqual(details);
  });
});

describe("withDayResult", () => {
  it("nie mutuje wejścia", () => {
    const before = emptyProgress();
    const after = withDayResult(before, "nisza", "2026-12-14", result(100));
    expect(before.games).toEqual({});
    expect(getDayResult(after, "nisza", "2026-12-14")?.score).toBe(100);
  });

  it("nie nadpisuje już zapisanego dnia (liczy się pierwszy wynik)", () => {
    const first = withDayResult(emptyProgress(), "nisza", "2026-12-14", result(100));
    const second = withDayResult(first, "nisza", "2026-12-14", result(400));
    expect(second).toBe(first);
    expect(getDayResult(second, "nisza", "2026-12-14")?.score).toBe(100);
  });
});

describe("computeStreak", () => {
  const today = "2026-12-14";

  it("pusta historia → 0", () => {
    expect(computeStreak(new Set(), today)).toBe(0);
  });

  it("zagrane dziś i 2 dni wcześniej → 3", () => {
    expect(computeStreak(new Set(["2026-12-12", "2026-12-13", "2026-12-14"]), today)).toBe(3);
  });

  it("dziś jeszcze nie zagrane, ale wczoraj tak → seria trwa", () => {
    expect(computeStreak(new Set(["2026-12-12", "2026-12-13"]), today)).toBe(2);
  });

  it("przerwa ponad 1 dzień → 0", () => {
    expect(computeStreak(new Set(["2026-12-11", "2026-12-12"]), today)).toBe(0);
  });

  it("dziura w środku przerywa serię", () => {
    expect(computeStreak(new Set(["2026-12-10", "2026-12-12", "2026-12-13", today]), today)).toBe(3);
  });

  it("przechodzi przez przełom roku", () => {
    expect(computeStreak(new Set(["2026-12-30", "2026-12-31", "2027-01-01"]), "2027-01-02")).toBe(3);
  });
});

describe("playedDateKeys / completedFlags", () => {
  const progress = progressWith([
    ["nisza", "2026-12-13", 100],
    ["w-okienko", "2026-12-14", 50],
  ]);

  it("bez id gry łączy wszystkie gry", () => {
    expect([...playedDateKeys(progress)].sort()).toEqual(["2026-12-13", "2026-12-14"]);
    expect([...playedDateKeys(progress, "nisza")]).toEqual(["2026-12-13"]);
  });

  it("zwraca flagi w kolejności podanych dni", () => {
    const days = ["2026-12-12", "2026-12-13", "2026-12-14"];
    expect(completedFlags(progress, days)).toEqual([false, true, true]);
    expect(completedFlags(progress, days, "nisza")).toEqual([false, true, false]);
  });
});

describe("computeGameStats", () => {
  it("0 gier → brak średniej i rekordu", () => {
    expect(computeGameStats(emptyProgress(), "nisza")).toEqual({
      played: 0,
      averageScore: null,
      bestScore: null,
    });
  });

  it("liczy rozegrane, zaokrągloną średnią i rekord tylko dla wybranej gry", () => {
    const progress = progressWith([
      ["nisza", "2026-12-12", 100],
      ["nisza", "2026-12-13", 151],
      ["nisza", "2026-12-14", 300],
      ["more-less", "2026-12-14", 15],
    ]);
    expect(computeGameStats(progress, "nisza")).toEqual({
      played: 3,
      averageScore: 184,
      bestScore: 300,
    });
  });
});

describe("withoutDayResult", () => {
  it("usuwa tylko wskazany dzień, bez mutowania wejścia", () => {
    const before = progressWith([
      ["nisza", "2026-12-13", 100],
      ["nisza", "2026-12-14", 200],
      ["w-okienko", "2026-12-14", 3],
    ]);
    const after = withoutDayResult(before, "nisza", "2026-12-14");
    expect(getDayResult(after, "nisza", "2026-12-14")).toBeNull();
    expect(getDayResult(after, "nisza", "2026-12-13")?.score).toBe(100);
    expect(getDayResult(after, "w-okienko", "2026-12-14")?.score).toBe(3);
    expect(getDayResult(before, "nisza", "2026-12-14")?.score).toBe(200);
  });

  it("usuwa pustą grę i zwraca wejście, gdy nie ma czego usuwać", () => {
    const before = progressWith([["nisza", "2026-12-14", 200]]);
    expect(withoutDayResult(before, "nisza", "2026-12-14").games).toEqual({});
    expect(withoutDayResult(before, "nisza", "2026-12-01")).toBe(before);
    expect(withoutDayResult(before, "more-less", "2026-12-14")).toBe(before);
  });
});

describe("warstwa przeglądarki", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  function stubWindow(storage: Partial<Storage> | (() => never)) {
    const win = new EventTarget();
    Object.defineProperty(win, "localStorage", {
      get: typeof storage === "function" ? storage : () => storage,
    });
    vi.stubGlobal("window", win);
    return win;
  }

  function memoryStorage(): Partial<Storage> {
    const data = new Map<string, string>();
    return {
      getItem: (k) => data.get(k) ?? null,
      setItem: (k, v) => void data.set(k, v),
    };
  }

  it("na serwerze (brak window) nie rzuca", () => {
    expect(readProgress()).toEqual(emptyProgress());
    expect(saveDayResult("nisza", "2026-12-14", result(1))).toBe(false);
    expect(() => subscribeProgress(() => {})()).not.toThrow();
  });

  it("zablokowany localStorage (tryb prywatny) nie rzuca", () => {
    stubWindow(() => {
      throw new DOMException("blocked", "SecurityError");
    });
    expect(readProgress()).toEqual(emptyProgress());
    expect(saveDayResult("nisza", "2026-12-14", result(1))).toBe(false);
  });

  it("pełny dysk przy zapisie → false", () => {
    stubWindow({
      getItem: () => null,
      setItem: () => {
        throw new DOMException("full", "QuotaExceededError");
      },
    });
    expect(saveDayResult("nisza", "2026-12-14", result(1))).toBe(false);
  });

  it("zapisuje, odczytuje i powiadamia subskrybentów", () => {
    const storage = memoryStorage();
    stubWindow(storage);
    const onChange = vi.fn();
    const unsubscribe = subscribeProgress(onChange);

    expect(saveDayResult("nisza", "2026-12-14", result(245))).toBe(true);
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(getDayResult(readProgress(), "nisza", "2026-12-14")?.score).toBe(245);
    expect(JSON.parse(storage.getItem!(STORAGE_KEY)!).version).toBe(1);

    // Drugi zapis tego samego dnia niczego nie zmienia i nie wysyła zdarzenia.
    expect(saveDayResult("nisza", "2026-12-14", result(500))).toBe(true);
    expect(onChange).toHaveBeenCalledTimes(1);

    unsubscribe();
    window.dispatchEvent(new Event(PROGRESS_EVENT));
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it("clearDayResult usuwa dzień i powiadamia subskrybentów", () => {
    stubWindow(memoryStorage());
    const onChange = vi.fn();
    subscribeProgress(onChange);

    saveDayResult("nisza", "2026-12-14", result(245));
    expect(clearDayResult("nisza", "2026-12-14")).toBe(true);
    expect(onChange).toHaveBeenCalledTimes(2);
    expect(getDayResult(readProgress(), "nisza", "2026-12-14")).toBeNull();
    // Po wyczyszczeniu można zapisać nowy wynik tego samego dnia.
    expect(saveDayResult("nisza", "2026-12-14", result(400))).toBe(true);
    expect(getDayResult(readProgress(), "nisza", "2026-12-14")?.score).toBe(400);
  });
});
