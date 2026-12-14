"use client";

import { useEffect, useEffectEvent, useState } from "react";

/**
 * Odliczanie do momentu `target` (ms z performance.now()), odświeżane w każdej klatce (rAF).
 * Zwraca pozostały czas w ms albo `null` przed pierwszą klatką: zegar czytamy tylko
 * w callbacku rAF, nigdy w renderze (wymóg prerenderu Next przy cacheComponents).
 *
 * Liczy względem czasu rzeczywistego, więc schowanie karty nie zatrzymuje odliczania:
 * po powrocie pierwsza klatka od razu wywoła `onDone`.
 */
export function useCountdown(target: number | null, onDone?: () => void): number | null {
  const [remaining, setRemaining] = useState<number | null>(null);
  const done = useEffectEvent(() => onDone?.());

  useEffect(() => {
    if (target === null) return;
    let frame = 0;
    const tick = () => {
      const left = Math.max(0, target - performance.now());
      setRemaining(left);
      if (left === 0) {
        done();
        return;
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target]);

  return remaining;
}
