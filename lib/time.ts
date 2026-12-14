/**
 * Czyste funkcje czasu dla strefy Europe/Warsaw.
 * Gry resetują się o północy czasu polskiego, niezależnie od strefy urządzenia gracza.
 * Żadna funkcja nie czyta zegara sama: "teraz" zawsze przychodzi jako argument
 * (łatwe testy + zgodność z prerenderem Next.js).
 */

export const WARSAW_TZ = "Europe/Warsaw";

const MONTHS_PL = [
  "styczeń",
  "luty",
  "marzec",
  "kwiecień",
  "maj",
  "czerwiec",
  "lipiec",
  "sierpień",
  "wrzesień",
  "październik",
  "listopad",
  "grudzień",
] as const;

/** Indeks = wynik getUTCDay() (0 = niedziela). */
const WEEKDAYS_SHORT_PL = ["Nd", "Pn", "Wt", "Śr", "Cz", "Pt", "So"] as const;

export interface WarsawParts {
  year: number;
  /** 1–12 */
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
}

const partsFormatter = new Intl.DateTimeFormat("en-GB", {
  timeZone: WARSAW_TZ,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
});

/** Data i godzina „na zegarku w Warszawie” dla danego momentu. */
export function getWarsawParts(date: Date): WarsawParts {
  const values: Record<string, number> = {};
  for (const part of partsFormatter.formatToParts(date)) {
    if (part.type !== "literal") values[part.type] = Number(part.value);
  }
  return {
    year: values.year,
    month: values.month,
    day: values.day,
    hour: values.hour,
    minute: values.minute,
    second: values.second,
  };
}

/** Przesunięcie Warszawy względem UTC w danym momencie (ms): +1 h zimą, +2 h latem. */
function warsawOffsetMs(date: Date): number {
  const p = getWarsawParts(date);
  const wallAsUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  const wholeSeconds = Math.floor(date.getTime() / 1000) * 1000;
  return wallAsUtc - wholeSeconds;
}

/**
 * Zamienia czas „na zegarku w Warszawie” na rzeczywisty moment (UTC).
 * Dzień może wyjść poza zakres miesiąca (np. 32) — Date.UTC go znormalizuje.
 */
export function warsawWallTimeToDate(
  year: number,
  month: number,
  day: number,
  hour = 0,
  minute = 0,
  second = 0,
): Date {
  const wallAsUtc = Date.UTC(year, month - 1, day, hour, minute, second);
  // Dwa przybliżenia wystarczą, bo offset zmienia się najwyżej raz w okolicy danego momentu.
  let ts = wallAsUtc - warsawOffsetMs(new Date(wallAsUtc));
  ts = wallAsUtc - warsawOffsetMs(new Date(ts));
  return new Date(ts);
}

/** Najbliższa północ w Warszawie (początek następnego dnia gry). */
export function nextWarsawMidnight(now: Date): Date {
  const p = getWarsawParts(now);
  return warsawWallTimeToDate(p.year, p.month, p.day + 1);
}

/** Ile milisekund zostało do północy w Warszawie. Uwzględnia doby 23- i 25-godzinne (zmiana czasu). */
export function msUntilWarsawMidnight(now: Date): number {
  return nextWarsawMidnight(now).getTime() - now.getTime();
}

/** 3 723 000 ms → "01:02:03". Wartości ujemne traktowane jak zero. */
export function formatCountdown(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return [hours, minutes, seconds].map((n) => String(n).padStart(2, "0")).join(":");
}

export interface CalendarDay {
  /** "RRRR-MM-DD" w czasie polskim — przyszły klucz zapisu wyników dnia. */
  key: string;
  day: number;
  weekdayShort: string;
  isToday: boolean;
}

/** Ostatnie `count` dni w czasie polskim, od najstarszego do dzisiejszego. */
export function lastWarsawDays(now: Date, count = 7): CalendarDay[] {
  const today = getWarsawParts(now);
  const days: CalendarDay[] = [];
  for (let offset = count - 1; offset >= 0; offset--) {
    // Czysta arytmetyka kalendarzowa (bez godzin), więc liczona w UTC.
    const d = new Date(Date.UTC(today.year, today.month - 1, today.day - offset));
    const key = [
      d.getUTCFullYear(),
      String(d.getUTCMonth() + 1).padStart(2, "0"),
      String(d.getUTCDate()).padStart(2, "0"),
    ].join("-");
    days.push({
      key,
      day: d.getUTCDate(),
      weekdayShort: WEEKDAYS_SHORT_PL[d.getUTCDay()],
      isToday: offset === 0,
    });
  }
  return days;
}

/** Nazwa bieżącego miesiąca w Warszawie, np. "grudzień". */
export function warsawMonthName(now: Date): string {
  return MONTHS_PL[getWarsawParts(now).month - 1];
}
