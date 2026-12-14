"use client";

import { startTransition, useEffect, useState } from "react";

/**
 * Bieżący czas odświeżany co `intervalMs`.
 * Przed zamontowaniem zwraca `null` — Next (cacheComponents) nie pozwala czytać zegara
 * w renderze, a placeholder jest taki sam na serwerze i w przeglądarce (brak błędów hydracji).
 */
export function useNow(intervalMs = 1000): Date | null {
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    const tick = () => startTransition(() => setNow(new Date()));
    tick();
    const id = setInterval(tick, intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);

  return now;
}
