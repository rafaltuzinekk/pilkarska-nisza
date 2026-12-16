import { describe, expect, it } from "vitest";
import {
  formatCountdown,
  formatDateKey,
  formatDayCount,
  getWarsawParts,
  isDateKey,
  lastWarsawDays,
  msUntilWarsawMidnight,
  nextWarsawMidnight,
  shiftDateKey,
  toDateKey,
  warsawDateKey,
  warsawMonthGrid,
  warsawMonthName,
} from "./time";

const HOUR = 3_600_000;

describe("getWarsawParts", () => {
  it("zimą dodaje 1 h do UTC", () => {
    expect(getWarsawParts(new Date("2026-12-14T15:30:00Z"))).toEqual({
      year: 2026,
      month: 12,
      day: 14,
      hour: 16,
      minute: 30,
      second: 0,
    });
  });

  it("latem dodaje 2 h i potrafi przejść na kolejny dzień", () => {
    const p = getWarsawParts(new Date("2026-07-01T22:30:00Z"));
    expect([p.month, p.day, p.hour]).toEqual([7, 2, 0]);
  });
});

describe("msUntilWarsawMidnight", () => {
  it("zwykły dzień zimą", () => {
    // 16:30 w Warszawie → 7,5 h do północy
    expect(msUntilWarsawMidnight(new Date("2026-12-14T15:30:00Z"))).toBe(7.5 * HOUR);
  });

  it("sekundę przed północą", () => {
    expect(msUntilWarsawMidnight(new Date("2026-12-14T22:59:59Z"))).toBe(1000);
  });

  it("dokładnie o północy liczy pełną kolejną dobę", () => {
    expect(msUntilWarsawMidnight(new Date("2026-12-14T23:00:00Z"))).toBe(24 * HOUR);
  });

  it("wiosenna zmiana czasu (29.03.2026) — doba ma 23 h", () => {
    // 00:00 CET 29.03 = 28.03 23:00 UTC
    expect(msUntilWarsawMidnight(new Date("2026-03-28T23:00:00Z"))).toBe(23 * HOUR);
    expect(nextWarsawMidnight(new Date("2026-03-29T12:00:00Z")).toISOString()).toBe(
      "2026-03-29T22:00:00.000Z",
    );
  });

  it("jesienna zmiana czasu (25.10.2026) — doba ma 25 h", () => {
    // 00:00 CEST 25.10 = 24.10 22:00 UTC
    expect(msUntilWarsawMidnight(new Date("2026-10-24T22:00:00Z"))).toBe(25 * HOUR);
    expect(nextWarsawMidnight(new Date("2026-10-25T12:00:00Z")).toISOString()).toBe(
      "2026-10-25T23:00:00.000Z",
    );
  });
});

describe("formatCountdown", () => {
  it("formatuje HH:MM:SS", () => {
    expect(formatCountdown(3_723_000)).toBe("01:02:03");
    expect(formatCountdown(24 * HOUR)).toBe("24:00:00");
  });

  it("ucina ułamki sekund i nie schodzi poniżej zera", () => {
    expect(formatCountdown(999)).toBe("00:00:00");
    expect(formatCountdown(-5000)).toBe("00:00:00");
  });
});

describe("lastWarsawDays", () => {
  it("zwraca 7 dni zakończonych dzisiejszym", () => {
    const days = lastWarsawDays(new Date("2026-12-14T12:00:00Z"));
    expect(days).toHaveLength(7);
    expect(days.map((d) => d.day)).toEqual([8, 9, 10, 11, 12, 13, 14]);
    expect(days.filter((d) => d.isToday).map((d) => d.key)).toEqual(["2026-12-14"]);
    expect(days[6].weekdayShort).toBe("Pn");
  });

  it("przechodzi przez przełom roku", () => {
    const days = lastWarsawDays(new Date("2027-01-02T12:00:00Z"));
    expect(days.map((d) => d.key)).toEqual([
      "2026-12-27",
      "2026-12-28",
      "2026-12-29",
      "2026-12-30",
      "2026-12-31",
      "2027-01-01",
      "2027-01-02",
    ]);
  });

  it("dzień liczy po czasie polskim, nie UTC", () => {
    // 23:30 UTC 31.12 to już 1.01 w Warszawie
    const days = lastWarsawDays(new Date("2026-12-31T23:30:00Z"));
    expect(days[6].key).toBe("2027-01-01");
  });
});

describe("warsawMonthName", () => {
  it("zwraca polską nazwę miesiąca w mianowniku", () => {
    expect(warsawMonthName(new Date("2026-12-14T12:00:00Z"))).toBe("grudzień");
    expect(warsawMonthName(new Date("2026-05-31T22:30:00Z"))).toBe("czerwiec");
  });
});

describe("klucze dat", () => {
  it("warsawDateKey liczy dzień po czasie polskim", () => {
    expect(warsawDateKey(new Date("2026-12-14T12:00:00Z"))).toBe("2026-12-14");
    expect(warsawDateKey(new Date("2026-12-31T23:30:00Z"))).toBe("2027-01-01");
  });

  it("toDateKey normalizuje dni spoza zakresu", () => {
    expect(toDateKey(2026, 12, 32)).toBe("2027-01-01");
    expect(toDateKey(2026, 3, 0)).toBe("2026-02-28");
  });

  it("shiftDateKey przechodzi przez przełom miesiąca i roku", () => {
    expect(shiftDateKey("2026-12-14", -1)).toBe("2026-12-13");
    expect(shiftDateKey("2027-01-01", -1)).toBe("2026-12-31");
    expect(shiftDateKey("2028-02-28", 1)).toBe("2028-02-29");
    expect(shiftDateKey("2026-03-01", -1)).toBe("2026-02-28");
  });

  it("formatDateKey zapisuje datę po polsku i nie przesuwa dnia", () => {
    expect(formatDateKey("2026-12-16")).toBe("16 grudnia 2026");
    expect(formatDateKey("2027-01-01")).toBe("1 stycznia 2027");
    expect(() => formatDateKey("wczoraj")).toThrow();
  });

  it("isDateKey odrzuca nieistniejące daty i zły format", () => {
    expect(isDateKey("2026-12-14")).toBe(true);
    expect(isDateKey("2026-02-30")).toBe(false);
    expect(isDateKey("2026-1-05")).toBe(false);
    expect(isDateKey("wczoraj")).toBe(false);
  });
});

describe("warsawMonthGrid", () => {
  it("grudzień 2026: 1.12 to wtorek → 1 puste pole, 31 dni", () => {
    const grid = warsawMonthGrid(new Date("2026-12-14T12:00:00Z"));
    expect(grid.monthName).toBe("grudzień");
    expect([grid.year, grid.month]).toEqual([2026, 12]);
    expect(grid.leadingBlanks).toBe(1);
    expect(grid.days).toHaveLength(31);
    expect(grid.days.filter((d) => d.isToday).map((d) => d.key)).toEqual(["2026-12-14"]);
  });

  it("luty 2028 (rok przestępny) ma 29 dni", () => {
    const grid = warsawMonthGrid(new Date("2028-02-10T12:00:00Z"));
    expect(grid.days).toHaveLength(29);
    expect(grid.days[28].key).toBe("2028-02-29");
    // 1.02.2028 to wtorek
    expect(grid.leadingBlanks).toBe(1);
  });

  it("miesiąc zaczynający się w niedzielę ma 6 pustych pól", () => {
    // 1.11.2026 to niedziela
    expect(warsawMonthGrid(new Date("2026-11-15T12:00:00Z")).leadingBlanks).toBe(6);
  });
});

describe("formatDayCount", () => {
  it("odmienia 'dzień' / 'dni'", () => {
    expect(formatDayCount(0)).toBe("0 dni");
    expect(formatDayCount(1)).toBe("1 dzień");
    expect(formatDayCount(2)).toBe("2 dni");
    expect(formatDayCount(12)).toBe("12 dni");
  });
});
