/**
 * Geometria wykresu strzałów. Oś: −1 = 10× za mało (lub 50 lat za wcześnie), 0 = poprawna
 * wartość, 1 = 10× za dużo (lub 50 lat za późno). Ta sama skala dzieli strzały w stats.ts.
 */

import { isYearUnit, YEAR_SPAN } from "./scoring";
import type { DistributionBucket } from "./stats";

/** Szerokość wygładzania, trochę poniżej szerokości jednego przedziału (2/21). */
const BANDWIDTH = 0.08;
const CURVE_STEPS = 96;

export interface CurvePoint {
  /** −1…1 */
  position: number;
  /** 0…1, gdzie 1 to najwyższy punkt krzywej. */
  height: number;
}

/**
 * Wygładzony rozkład strzałów: krzywa i funkcja wysokości w dowolnym miejscu osi. Znacznik
 * gracza korzysta z tej samej funkcji, więc leży dokładnie na linii.
 */
export function smoothDistribution(distribution: readonly DistributionBucket[]): {
  curve: CurvePoint[];
  heightAt: (position: number) => number;
} {
  const centers = distribution.map((_, i) => (2 * i + 1) / distribution.length - 1);
  const density = (position: number) =>
    distribution.reduce(
      (sum, { players }, i) =>
        sum + players * Math.exp(-(((position - centers[i]) / BANDWIDTH) ** 2) / 2),
      0,
    );

  const samples = Array.from({ length: CURVE_STEPS + 1 }, (_, i) => {
    const position = (2 * i) / CURVE_STEPS - 1;
    return { position, value: density(position) };
  });
  const max = Math.max(...samples.map((s) => s.value));
  const toHeight = (value: number) => (max > 0 ? Math.min(1, value / max) : 0);

  return {
    curve: samples.map(({ position, value }) => ({ position, height: toHeight(value) })),
    heightAt: (position) => toHeight(density(position)),
  };
}

export interface AxisTick {
  position: number;
  /** Jeden lub dwa wiersze: pełne „10× wysoko” nie mieści się pod wykresem na telefonie. */
  lines: readonly string[];
}

const THREE_TIMES = Math.log10(3);
const NUMBER_TICKS: readonly AxisTick[] = [
  { position: -1, lines: ["10×", "nisko"] },
  { position: -THREE_TIMES, lines: ["3×", "nisko"] },
  { position: 0, lines: ["Cel"] },
  { position: THREE_TIMES, lines: ["3×", "wysoko"] },
  { position: 1, lines: ["10×", "wysoko"] },
];
const YEAR_TICKS: readonly AxisTick[] = [-50, -20, 0, 20, 50].map((years) => ({
  position: years / YEAR_SPAN,
  lines: [years === 0 ? "Cel" : `${years < 0 ? "−" : "+"}${Math.abs(years)}`],
}));

export function axisTicks(unitLabel: string | null): readonly AxisTick[] {
  return isYearUnit(unitLabel) ? YEAR_TICKS : NUMBER_TICKS;
}
