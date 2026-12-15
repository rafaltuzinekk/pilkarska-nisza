import { activeBucketIndex } from "@/lib/nisza/stats";
import { NISZA_MAX_SCORE, type NiszaHistogramBucket } from "@/lib/nisza/types";
import { cn } from "@/lib/utils";

// Układ w jednostkach viewBox; szerokość odpowiada mniej więcej karcie na telefonie.
const WIDTH = 340;
const SIDE = 12; // miejsce na skrajne etykiety („TY”, 0 i 500)
const TOP = 20; // miejsce na „TY” nad najwyższym słupkiem
const PLOT_HEIGHT = 96;
const BASELINE = TOP + PLOT_HEIGHT;
const HEIGHT = BASELINE + 18;
const PLOT_WIDTH = WIDTH - 2 * SIDE;
const BAR_GAP = 3;
/** Niepusty kubełek zawsze widać, nawet gdy ma kilku graczy na tysiące. */
const MIN_BAR = 3;
const TICKS = [0, 100, 200, 300, 400, 500];

/** Słupek z zaokrągloną górą i prostą podstawą. */
function barPath(x: number, width: number, height: number): string {
  const r = Math.min(3, height);
  const top = BASELINE - height;
  return `M${x} ${BASELINE}V${top + r}q0 ${-r} ${r} ${-r}h${width - 2 * r}q${r} 0 ${r} ${r}V${BASELINE}z`;
}

interface ScoreHistogramProps {
  buckets: readonly NiszaHistogramBucket[];
  score: number;
  /** `null`, gdy nie ma jeszcze wyników innych graczy. */
  percentile: number | null;
}

/** Rozkład dzisiejszych wyników (0–500 pkt) z wyróżnionym słupkiem gracza. */
export function ScoreHistogram({ buckets, score, percentile }: ScoreHistogramProps) {
  const active = activeBucketIndex(buckets, score);
  if (active === -1) return null;

  const maxPlayers = Math.max(1, ...buckets.map((b) => b.players));
  const slot = PLOT_WIDTH / buckets.length;
  const barHeight = (players: number, isActive: boolean) =>
    players > 0 || isActive ? Math.max(MIN_BAR, (players / maxPlayers) * PLOT_HEIGHT) : 0;

  return (
    <figure className="w-full">
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        role="img"
        aria-label={`Rozkład dzisiejszych wyników graczy od 0 do ${NISZA_MAX_SCORE} pkt. Twój wynik: ${score} pkt, w przedziale ${buckets[active].min}–${buckets[active].max} pkt.`}
        className="block h-auto w-full"
      >
        {buckets.map((bucket, i) => {
          const height = barHeight(bucket.players, i === active);
          if (height === 0) return null;
          return (
            <path
              key={bucket.min}
              d={barPath(SIDE + i * slot + BAR_GAP / 2, slot - BAR_GAP, height)}
              className={cn(i === active ? "fill-nisza" : "fill-[#4a4a47]")}
            />
          );
        })}
        <text
          x={SIDE + (active + 0.5) * slot}
          y={BASELINE - barHeight(buckets[active].players, true) - 6}
          textAnchor="middle"
          className="fill-foreground text-[12px] font-bold"
        >
          TY
        </text>
        <line
          x1={SIDE}
          x2={WIDTH - SIDE}
          y1={BASELINE + 0.5}
          y2={BASELINE + 0.5}
          className="stroke-border"
        />
        {TICKS.map((tick) => (
          <text
            key={tick}
            x={SIDE + (tick / NISZA_MAX_SCORE) * PLOT_WIDTH}
            y={HEIGHT - 3}
            textAnchor="middle"
            className="fill-muted-foreground text-[11px] tabular-nums"
          >
            {tick}
          </text>
        ))}
      </svg>
      {percentile !== null && (
        <figcaption className="mt-4 text-base">
          Dalej niż <span className="font-bold tabular-nums">{percentile}%</span> dzisiejszych graczy
        </figcaption>
      )}
    </figure>
  );
}
