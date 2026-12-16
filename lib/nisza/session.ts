/**
 * Anonimowy identyfikator gracza w tej przeglądarce, wspólny dla wszystkich trybów. Dzięki
 * niemu serwer liczy wynik każdej edycji najwyżej raz. Nie zawiera żadnych danych o graczu.
 */

import { isUuid, randomUuid } from "../uuid";

export const NISZA_SESSION_KEY = "pilkarska-nisza:session-id";

/** Zapas na czas wizyty, gdy localStorage jest niedostępny (np. tryb prywatny). */
let memoryId: string | null = null;

function readStoredId(): string | null {
  try {
    const stored = window.localStorage.getItem(NISZA_SESSION_KEY);
    return isUuid(stored) ? stored : null;
  } catch {
    // Brak dostępu do localStorage: zostaje id w pamięci.
    return null;
  }
}

/** Id gracza, który już w coś zagrał; `null` przy pierwszej wizycie. Nie tworzy nowego. */
export function findNiszaSessionId(): string | null {
  return readStoredId() ?? memoryId;
}

/** Zapisane id, a przy pierwszym użyciu nowe. Nigdy nie rzuca; tylko w przeglądarce. */
export function getNiszaSessionId(): string {
  const stored = readStoredId();
  if (stored) return stored;

  memoryId ??= randomUuid();
  try {
    window.localStorage.setItem(NISZA_SESSION_KEY, memoryId);
  } catch {
    // jw.
  }
  return memoryId;
}

/** Zapomina id, więc następna gra liczy się jak gra nowego gracza (narzędzie deweloperskie). */
export function clearNiszaSessionId(): void {
  memoryId = null;
  try {
    window.localStorage.removeItem(NISZA_SESSION_KEY);
  } catch {
    // jw.
  }
}
