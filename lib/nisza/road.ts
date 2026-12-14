/**
 * Geometria „Drogi na Stadion” — czyste funkcje bez Reacta i bez DOM.
 *
 * Jednostka długości to „ekran” = szerokość okna sceny. Piłkarz stoi zawsze na stałej kotwicy
 * (ROAD_ANCHOR szerokości okna), a świat przesuwa się pod nim jak za kamerą śledzącą.
 * Trasa 0–500 pkt ma ROAD_TRACK_SCREENS ekranów (1 ekran na scenerię).
 *
 * Każda warstwa (tło, murawa) ma własny współczynnik parallax `factor`: przesuwa się o
 * `cameraOffset(score, factor)`, a jej scenerie są rozmieszczone tak, że granica scenerii `k`
 * wypada dokładnie pod piłkarzem, gdy wynik osiąga `minScore` tej scenerii — w każdej warstwie.
 */

import { SCENERIES, sceneryForScore } from "./scenery";
import { NISZA_MAX_SCORE } from "./types";

/** Pozycja piłkarza w oknie (ułamek szerokości od lewej). */
export const ROAD_ANCHOR = 0.3;
/** Długość trasy 0–500 pkt w ekranach. */
export const ROAD_TRACK_SCREENS = SCENERIES.length;
/** Tło scenerii przesuwa się wolniej niż murawa (parallax). */
export const BACKDROP_PARALLAX = 0.8;
export const GROUND_PARALLAX = 1;

/** Czas biegu: krótki przyrost — szybciej, pełne 100 pkt — najdłużej. */
export const RUN_MIN_MS = 1100;
export const RUN_MAX_MS = 1400;

function clampScore(score: number): number {
  return Math.min(NISZA_MAX_SCORE, Math.max(0, score));
}

/** Postęp 0..1 (wartości spoza 0–500 są przycinane). */
export function progressFraction(score: number): number {
  return clampScore(score) / NISZA_MAX_SCORE;
}

export function sceneryIndexForScore(score: number): number {
  return sceneryForScore(score).index;
}

/** Czy przyrost z `prev` do `next` przeniósł piłkarza do dalszej scenerii (także o kilka naraz). */
export function didAdvanceScenery(prev: number, next: number): boolean {
  return sceneryIndexForScore(next) > sceneryIndexForScore(prev);
}

/** Ile punktów brakuje do następnej scenerii; `null` na ostatniej. */
export function pointsToNextScenery(score: number): number | null {
  const next = SCENERIES[sceneryIndexForScore(score) + 1];
  return next ? next.minScore - clampScore(score) : null;
}

/** Przesunięcie warstwy (w ekranach) dla danego wyniku. */
export function cameraOffset(score: number, factor: number = GROUND_PARALLAX): number {
  return progressFraction(score) * ROAD_TRACK_SCREENS * factor;
}

/** Szerokość warstwy w ekranach: trasa + jeden ekran widoku. */
export function layerWidth(factor: number): number {
  return 1 + ROAD_TRACK_SCREENS * factor;
}

export interface LayerSpan {
  /** Początek w ekranach od lewej krawędzi warstwy. */
  start: number;
  /** Szerokość w ekranach. */
  width: number;
}

/** Pozycja (w ekranach) punktu trasy o wyniku `score` na warstwie o współczynniku `factor`. */
export function roadPosition(score: number, factor: number = GROUND_PARALLAX): number {
  return ROAD_ANCHOR + cameraOffset(score, factor);
}

/**
 * Odcinek warstwy zajmowany przez scenerię `index`. Pierwsza zaczyna się od 0 (pokrywa też
 * miejsce przed kotwicą), ostatnia sięga końca warstwy (meta i widok za nią).
 */
export function sceneryBounds(index: number, factor: number): LayerSpan {
  const startOf = (i: number) => (i <= 0 ? 0 : roadPosition(SCENERIES[i].minScore, factor));
  const start = startOf(index);
  const end = index >= SCENERIES.length - 1 ? layerWidth(factor) : startOf(index + 1);
  return { start, width: end - start };
}

/** Czas biegu z `prev` do `next` w ms; 0, gdy wynik nie wzrósł (piłkarz stoi). */
export function runDurationMs(prev: number, next: number): number {
  const delta = clampScore(next) - clampScore(prev);
  if (delta <= 0) return 0;
  const share = Math.min(1, delta / 100);
  return Math.round(RUN_MIN_MS + (RUN_MAX_MS - RUN_MIN_MS) * share);
}
