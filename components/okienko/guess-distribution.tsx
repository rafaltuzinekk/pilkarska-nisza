import type { ReactNode } from "react";
import type { OkienkoRound } from "@/lib/okienko/api";
import { axisTicks, smoothDistribution } from "@/lib/okienko/chart";
import { formatNumber } from "@/lib/okienko/format";
import { scoreColor } from "@/lib/okienko/score-color";
import { axisPosition } from "@/lib/okienko/stats";
import { cn } from "@/lib/utils";

// Układ w jednostkach viewBox; szerokość odpowiada mniej więcej karcie na telefonie.
const WIDTH = 340;
const SIDE = 24; // połowa najszerszej skrajnej etykiety
const TOP = 26; // miejsce na „TY” nad szczytem krzywej
const PLOT_HEIGHT = 84;
const BASELINE = TOP + PLOT_HEIGHT;
const LINE_HEIGHT = 13;
const HEIGHT = BASELINE + 8 + 2 * LINE_HEIGHT;

const toX = (position: number) => SIDE + ((position + 1) / 2) * (WIDTH - 2 * SIDE);
const toY = (height: number) => BASELINE - height * PLOT_HEIGHT;

interface GuessDistributionProps {
  round: OkienkoRound;
  unitLabel: string | null;
}

/**
 * Gdzie strzelali gracze względem poprawnej wartości. Przy jednym graczu nie ma czego
 * porównywać, więc zostaje sama oś z jego strzałem, bez krzywej i percentyla.
 */
export function GuessDistribution({ round, unitLabel }: GuessDistributionProps) {
  const { guess, correctValue, points, stats } = round;
  const hasOthers = stats.players >= 2;
  const { curve, heightAt } = smoothDistribution(stats.distribution);

  const position = axisPosition(guess, { correctValue, unitLabel });
  const x = toX(position);
  const y = toY(hasOthers ? heightAt(position) : 0);
  const line = curve
    .map((p, i) => `${i === 0 ? "M" : "L"}${toX(p.position).toFixed(1)} ${toY(p.height).toFixed(1)}`)
    .join("");

  return (
    <figure className="w-full">
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        role="img"
        aria-label={`Rozkład strzałów graczy względem poprawnej wartości ${formatNumber(correctValue)}. Twój strzał: ${formatNumber(guess)}.`}
        className="block h-auto w-full"
      >
        {axisTicks(unitLabel).map((tick) => {
          const isTarget = tick.position === 0;
          const tickX = toX(tick.position);
          return (
            <g key={tick.position}>
              <line
                x1={tickX}
                x2={tickX}
                y1={TOP}
                y2={BASELINE}
                strokeDasharray={isTarget ? undefined : "2 4"}
                className={isTarget ? "stroke-foreground/45" : "stroke-foreground/15"}
              />
              {tick.lines.map((text, i) => (
                <text
                  key={text}
                  x={tickX}
                  y={BASELINE + 8 + (i + 0.7) * LINE_HEIGHT}
                  textAnchor="middle"
                  className={cn(
                    "text-[11px] tabular-nums",
                    isTarget ? "fill-foreground font-semibold" : "fill-muted-foreground",
                  )}
                >
                  {text}
                </text>
              ))}
            </g>
          );
        })}

        {hasOthers && (
          <>
            <path
              d={`${line}L${toX(1)} ${BASELINE}L${toX(-1)} ${BASELINE}Z`}
              className="fill-foreground/10"
            />
            <path
              d={line}
              fill="none"
              strokeWidth={2}
              strokeLinejoin="round"
              className="stroke-muted-foreground"
            />
          </>
        )}
        <line
          x1={toX(-1)}
          x2={toX(1)}
          y1={BASELINE + 0.5}
          y2={BASELINE + 0.5}
          className="stroke-input"
        />

        <circle
          cx={x}
          cy={y}
          r={6}
          strokeWidth={2}
          fill={scoreColor(points)}
          className="stroke-card"
        />
        <text x={x} y={y - 12} textAnchor="middle" className="fill-foreground text-[12px] font-bold">
          TY
        </text>
      </svg>

      <figcaption className="mt-3 text-center text-sm text-balance text-muted-foreground">
        {hasOthers ? (
          <>
            {stats.percentile !== null && (
              <>
                Celniej niż <Strong>{stats.percentile}%</Strong> graczy
              </>
            )}
            {stats.median !== null && (
              <>
                {" "}
                · Mediana: <Strong>{formatNumber(stats.median)}</Strong>
              </>
            )}
          </>
        ) : (
          "To pierwszy strzał w tym pytaniu. Wykres wypełnią kolejni gracze."
        )}
      </figcaption>
    </figure>
  );
}

function Strong({ children }: { children: ReactNode }) {
  return (
    <span className="font-semibold whitespace-nowrap text-foreground tabular-nums">{children}</span>
  );
}
