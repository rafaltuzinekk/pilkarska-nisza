/** Skala celności rundy: od czerwonego (0 pkt) przez pomarańczowy i żółty do zielonego (100 pkt). */

import { OKIENKO_MAX_POINTS } from "./types";

const RED_HUE = 4;
const GREEN_HUE = 136;
/** Powyżej 1: żółty wypada w połowie skali, a pełna zieleń zostaje dla wyników bliskich 100. */
const HUE_CURVE = 1.4;

/** Odcień HSL dla punktów rundy; wartości spoza 0–100 są przycinane. */
export function scoreHue(points: number): number {
  const fraction = Math.min(1, Math.max(0, points / OKIENKO_MAX_POINTS));
  return Math.round(RED_HUE + fraction ** HUE_CURVE * (GREEN_HUE - RED_HUE));
}

/** Kolor CSS dla punktów rundy, czytelny na ciemnym tle. `alpha` służy do tła i obramowań. */
export function scoreColor(points: number, alpha = 1): string {
  return `hsl(${scoreHue(points)} 72% 58% / ${alpha})`;
}

/** Ta sama skala w 4 krokach, do skopiowanego wyniku. */
export function scoreEmoji(points: number): string {
  if (points >= 75) return "🟢";
  if (points >= 50) return "🟡";
  if (points >= 25) return "🟠";
  return "🔴";
}
