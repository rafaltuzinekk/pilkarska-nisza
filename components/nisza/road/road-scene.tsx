/**
 * Kamera „Drogi na Stadion”: składa warstwy i przesuwa je według wyniku.
 * Grafika pochodzi z `scenery-art.tsx` i `player-sprite.tsx`, geometria z `lib/nisza/road.ts`.
 *
 *   niebo + tło scenerii (parallax 0.8) → murawa + rekwizyty + meta (1.0) → piłkarz na kotwicy
 *
 * Każda warstwa to jeden pasek z jedną transformacją `translateX(-x%)` (procent własnej szerokości),
 * więc nic nie trzeba mierzyć w DOM. Obie warstwy mają ten sam czas i easing przejścia.
 */

import type { CSSProperties, ReactNode } from "react";
import {
  BACKDROP_PARALLAX,
  cameraOffset,
  GROUND_PARALLAX,
  layerWidth,
  ROAD_ANCHOR,
  roadPosition,
  sceneryBounds,
} from "@/lib/nisza/road";
import { NISZA_MAX_SCORE } from "@/lib/nisza/types";
import { cn } from "@/lib/utils";
import { PlayerSprite } from "./player-sprite";
import { FinishProp, SCENERY_ART } from "./scenery-art";

/** Ease-in-out z miękkim dobiegiem. */
export const RUN_EASING = "cubic-bezier(0.45, 0, 0.2, 1)";
/** Połowa szerokości strefy przenikania sąsiednich scenerii (w ekranach). */
const BLEND = 0.08;
/** Meta stoi tuż przed piłkarzem z kompletem 500 pkt. */
const FINISH_GAP = 0.09;

const LAST = SCENERY_ART.length - 1;

interface Span {
  from: number;
  to: number;
}

/** Odcinek scenerii poszerzony o strefę przenikania (poza krawędziami warstwy — bez poszerzenia). */
function blendedSpan(index: number, factor: number): Span {
  const { start, width } = sceneryBounds(index, factor);
  return {
    from: index === 0 ? start : start - BLEND,
    to: index === LAST ? start + width : start + width + BLEND,
  };
}

const pct = (value: number, of: number) => `${(value / of) * 100}%`;

/** Ciągłe przejście kolorów scenerii wzdłuż warstwy (niebo, murawa). */
function sceneryGradient(colors: readonly string[], factor: number): string {
  const total = layerWidth(factor);
  const stops = colors.flatMap((color, i) => {
    const { start, width } = sceneryBounds(i, factor);
    const from = i === 0 ? 0 : start + BLEND;
    const to = i === LAST ? total : start + width - BLEND;
    return [`${color} ${pct(from, total)}`, `${color} ${pct(to, total)}`];
  });
  return `linear-gradient(90deg, ${stops.join(", ")})`;
}

const SKY_GRADIENT = sceneryGradient(
  SCENERY_ART.map((a) => a.sky),
  BACKDROP_PARALLAX,
);
const TURF_GRADIENT = sceneryGradient(
  SCENERY_ART.map((a) => a.turf),
  GROUND_PARALLAX,
);

/** Fragment warstwy dla jednej scenerii; krawędzie wtapiają się w sąsiadów maską. */
function SceneSlot({
  index,
  factor,
  className,
  children,
}: {
  index: number;
  factor: number;
  className: string;
  children: ReactNode;
}) {
  const total = layerWidth(factor);
  const { from, to } = blendedSpan(index, factor);
  const fade = pct(2 * BLEND, to - from);
  const mask = `linear-gradient(90deg, ${index === 0 ? "#000" : "transparent"} 0%, #000 ${
    index === 0 ? "0%" : fade
  }, #000 calc(100% - ${index === LAST ? "0%" : fade}), ${index === LAST ? "#000" : "transparent"} 100%)`;
  return (
    <div
      className={cn("absolute overflow-hidden", className)}
      style={{ left: pct(from, total), width: pct(to - from, total), maskImage: mask, WebkitMaskImage: mask }}
    >
      {children}
    </div>
  );
}

function Layer({
  factor,
  score,
  transition,
  children,
}: {
  factor: number;
  score: number;
  transition: string;
  children: ReactNode;
}) {
  const total = layerWidth(factor);
  const style: CSSProperties = {
    width: `${total * 100}%`,
    transform: `translate3d(-${pct(cameraOffset(score, factor), total)}, 0, 0)`,
    transition,
  };
  return (
    <div className="absolute inset-y-0 left-0 will-change-transform" style={style}>
      {children}
    </div>
  );
}

interface RoadSceneProps {
  score: number;
  /** Czas przejścia kamery w ms; 0 = natychmiastowy przeskok. */
  transitionMs: number;
  running: boolean;
  golden: boolean;
  /**
   * Złoty błysk przy dobiegu: nowy `key` odpala go po `delayMs` (= stały czas biegu tej rundy,
   * nie `transitionMs`, które po dobiegu spada do 0 i „przewinęłoby” animację); `null` = brak.
   */
  flash: { key: number; delayMs: number } | null;
}

/** Linia horyzontu na 70% wysokości: nad nią tło scenerii, pod nią pas murawy. */
const BACKDROP_BAND = "top-0 bottom-[30%]";
const TURF_BAND = "top-[70%] bottom-0";

export function RoadScene({ score, transitionMs, running, golden, flash }: RoadSceneProps) {
  const transition = transitionMs > 0 ? `transform ${transitionMs}ms ${RUN_EASING}` : "none";
  const groundTotal = layerWidth(GROUND_PARALLAX);
  const finishAt = roadPosition(NISZA_MAX_SCORE, GROUND_PARALLAX) + FINISH_GAP;

  return (
    <div aria-hidden className="absolute inset-0 overflow-hidden">
      <Layer factor={BACKDROP_PARALLAX} score={score} transition={transition}>
        <div className="absolute inset-0" style={{ background: SKY_GRADIENT }} />
        {SCENERY_ART.map(({ Backdrop }, i) => (
          <SceneSlot key={i} index={i} factor={BACKDROP_PARALLAX} className={BACKDROP_BAND}>
            <Backdrop />
          </SceneSlot>
        ))}
      </Layer>

      <Layer factor={GROUND_PARALLAX} score={score} transition={transition}>
        <div className={cn("absolute inset-x-0", TURF_BAND)} style={{ background: TURF_GRADIENT }} />
        {SCENERY_ART.map(({ Turf }, i) => (
          <SceneSlot key={i} index={i} factor={GROUND_PARALLAX} className={TURF_BAND}>
            <Turf />
          </SceneSlot>
        ))}
        <div
          className="absolute bottom-[9%] h-[40%] -translate-x-1/2"
          style={{ left: pct(finishAt, groundTotal), aspectRatio: "28 / 40" }}
        >
          <FinishProp />
        </div>
      </Layer>

      <div
        className="absolute bottom-[8%] h-[34%] -translate-x-1/2"
        style={{ left: `${ROAD_ANCHOR * 100}%`, aspectRatio: "32 / 40" }}
      >
        {flash && golden && (
          <span
            key={flash.key}
            className="nisza-golden-flash pointer-events-none absolute top-1/2 left-1/2 aspect-square h-[150%] -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-okienko bg-okienko/15"
            style={{ "--flash-delay": `${flash.delayMs}ms` } as CSSProperties}
          />
        )}
        <PlayerSprite state={running ? "run" : "idle"} golden={golden} />
      </div>
    </div>
  );
}
