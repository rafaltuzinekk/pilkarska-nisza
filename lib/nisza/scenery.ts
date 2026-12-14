/**
 * Scenerie „Drogi na Stadion”: piłkarz biegnie od łąki aż po stadion finałowy
 * wraz ze skumulowanym wynikiem 0–500 pkt. Zakres dzielimy na 6 równych odcinków.
 * Geometria sceny i kamery: lib/nisza/road.ts; grafika: components/nisza/road/.
 */

import { NISZA_MAX_SCORE } from "./types";

export interface Scenery {
  /** 0–5 */
  index: number;
  name: string;
  /** Najniższy wynik, od którego zaczyna się sceneria. */
  minScore: number;
}

export const SCENERY_NAMES = [
  "Łąka",
  "Boisko wiejskie (B-klasa)",
  "Orlik / Stadion lokalny",
  "Stadion Ekstraklasy",
  "Europejska Arena",
  "Stadion Finałowy",
] as const;

export const SCENERIES: readonly Scenery[] = SCENERY_NAMES.map((name, index) => ({
  index,
  name,
  minScore: Math.ceil((index * NISZA_MAX_SCORE) / SCENERY_NAMES.length),
}));

/** Sceneria dla wyniku (wartości spoza 0–500 są przycinane). */
export function sceneryForScore(score: number): Scenery {
  const clamped = Math.min(NISZA_MAX_SCORE, Math.max(0, score));
  const index = Math.min(
    SCENERIES.length - 1,
    Math.floor((clamped * SCENERIES.length) / NISZA_MAX_SCORE),
  );
  return SCENERIES[index];
}
