"use client";

import { useNow } from "@/components/activity/use-now";
import { warsawDateKey } from "@/lib/time";

/**
 * Klucz dzisiejszego dnia gry w czasie polskim ("RRRR-MM-DD"), `null` przed zamontowaniem.
 * Sprawdzany co 30 s, więc po północy sam przełącza się na nowy dzień.
 */
export function useTodayKey(): string | null {
  const now = useNow(30_000);
  return now ? warsawDateKey(now) : null;
}
