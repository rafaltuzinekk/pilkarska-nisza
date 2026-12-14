import { describe, expect, it } from "vitest";
import {
  formatCountdown,
  getWarsawParts,
  lastWarsawDays,
  msUntilWarsawMidnight,
  nextWarsawMidnight,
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
