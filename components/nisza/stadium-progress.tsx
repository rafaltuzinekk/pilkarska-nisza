import { SCENERIES, sceneryForScore } from "@/lib/nisza/scenery";
import { NISZA_MAX_SCORE } from "@/lib/nisza/types";

/**
 * Zarezerwowany slot „Droga na Stadion” (stała wysokość — Sesja 2.3 podmieni go na animację
 * biegu przez 6 scenerii). Na razie: nazwa bieżącej scenerii i pasek 0–500 pkt z podziałkami.
 */
export function StadiumProgress({ score }: { score: number }) {
  const scenery = sceneryForScore(score);
  const fraction = Math.min(1, Math.max(0, score / NISZA_MAX_SCORE));

  return (
    <section
      aria-label="Droga na Stadion"
      className="flex h-20 flex-col justify-center gap-2.5 rounded-2xl border border-border bg-card px-4"
    >
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <span className="text-muted-foreground">Droga na Stadion</span>
        <span className="truncate font-semibold">{scenery.name}</span>
      </div>
      <div className="relative h-2 overflow-hidden rounded-full bg-muted">
        <div
          className="h-full origin-left rounded-full bg-nisza transition-transform duration-700 ease-out"
          style={{ transform: `scaleX(${fraction})` }}
        />
        {SCENERIES.slice(1).map((s) => (
          <span
            key={s.index}
            aria-hidden
            className="absolute top-0 h-full w-0.5 bg-background/70"
            style={{ left: `${(s.minScore / NISZA_MAX_SCORE) * 100}%` }}
          />
        ))}
      </div>
    </section>
  );
}
