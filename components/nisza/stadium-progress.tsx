"use client";

import { useEffect, useState } from "react";
import { didAdvanceScenery, pointsToNextScenery, progressFraction, runDurationMs } from "@/lib/nisza/road";
import { SCENERIES, sceneryForScore } from "@/lib/nisza/scenery";
import { NISZA_MAX_SCORE } from "@/lib/nisza/types";
import { cn } from "@/lib/utils";
import { RoadScene, RUN_EASING } from "./road/road-scene";
import { useReducedMotion } from "./road/use-reduced-motion";

/** Jak długo po dobiegu pasek pokazuje „Awans: …”. */
const ADVANCE_HOLD_MS = 3000;

interface Run {
  id: number;
  from: number;
  to: number;
  /** Czas biegu w ms (0 przy reduced motion — natychmiastowy przeskok). */
  ms: number;
  advanced: boolean;
  /** running — piłkarz biegnie; arrived — dobiegł (ewentualny „Awans”); settled — spokój. */
  phase: "running" | "arrived" | "settled";
}

interface StadiumProgressProps {
  /** Suma punktów; jej wzrost uruchamia bieg od poprzedniej wartości. */
  score: number;
  /** Złota Piłka w bieżącej rundzie — złoty akcent przy dobiegu. */
  golden?: boolean;
  /** game — animuje zmiany wyniku; static — scena ustawiona na wyniku (ekran podsumowania). */
  variant?: "game" | "static";
}

/**
 * „Droga na Stadion”: piłkarz stoi na sumie punktów, a po każdej punktowanej rundzie
 * biegnie do nowej sumy przez 6 scenerii (0–500 pkt). Pierwszy montaż — także wznowienie
 * przerwanej gry — ustawia scenę od razu, bez biegu.
 */
export function StadiumProgress({ score, golden = false, variant = "game" }: StadiumProgressProps) {
  const reducedMotion = useReducedMotion();
  const animated = variant === "game" && !reducedMotion;

  // Zmiana wyniku wykryta w renderze („adjust state on prop change”): ten sam render
  // ustawia nowe położenie kamery i czas przejścia, więc przeglądarka animuje od starej pozycji.
  const [shownScore, setShownScore] = useState(score);
  const [run, setRun] = useState<Run | null>(null);
  if (score !== shownScore) {
    setShownScore(score);
    if (score > shownScore) {
      const ms = animated ? runDurationMs(shownScore, score) : 0;
      setRun({
        id: (run?.id ?? 0) + 1,
        from: shownScore,
        to: score,
        ms,
        advanced: didAdvanceScenery(shownScore, score),
        phase: ms > 0 ? "running" : "arrived",
      });
    } else {
      setRun(null);
    }
  }

  const runId = run?.id;
  const runPhase = run?.phase;
  const runMs = run?.ms ?? 0;
  useEffect(() => {
    if (runId === undefined || runPhase === "settled") return;
    const timer = setTimeout(
      () =>
        setRun((current) =>
          current && current.id === runId
            ? { ...current, phase: current.phase === "running" ? "arrived" : "settled" }
            : current,
        ),
      runPhase === "running" ? runMs : ADVANCE_HOLD_MS,
    );
    return () => clearTimeout(timer);
  }, [runId, runPhase, runMs]);

  const running = run?.phase === "running";
  const transitionMs = running ? run.ms : 0;
  const scenery = sceneryForScore(running ? run.from : score);
  const advance = run?.advanced === true && run.phase === "arrived";
  const toNext = pointsToNextScenery(score);
  const nextScenery = SCENERIES[scenery.index + 1];

  return (
    <section
      aria-label="Droga na Stadion"
      className="overflow-hidden rounded-2xl border border-border bg-card"
    >
      <div className="relative h-[116px] md:h-[140px]">
        <RoadScene
          score={score}
          transitionMs={transitionMs}
          running={running}
          golden={golden}
          flash={animated && run ? { key: run.id, delayMs: run.ms } : null}
        />
        <div className="pointer-events-none absolute inset-x-0 top-0 flex items-center justify-between gap-2 p-2 text-[11px] leading-none md:text-xs">
          <p
            aria-live="polite"
            key={advance ? `awans-${run.id}` : "stadion"}
            className={cn(
              "truncate rounded-full bg-background/60 px-2.5 py-1.5 font-semibold backdrop-blur-sm",
              advance && "nisza-advance text-nisza",
            )}
          >
            {advance ? `Awans: ${scenery.name}` : scenery.name}
          </p>
          <p className="shrink-0 rounded-full bg-background/60 px-2.5 py-1.5 text-muted-foreground tabular-nums backdrop-blur-sm">
            Etap {scenery.index + 1}/{SCENERIES.length}
          </p>
        </div>
      </div>

      <div className="px-3 py-2">
        <div
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={NISZA_MAX_SCORE}
          aria-valuenow={score}
          aria-label={
            toNext !== null && nextScenery
              ? `${score} z ${NISZA_MAX_SCORE} pkt, do etapu ${nextScenery.name} brakuje ${toNext} pkt`
              : `${score} z ${NISZA_MAX_SCORE} pkt, ostatni etap`
          }
          className="relative h-1 overflow-hidden rounded-full bg-muted"
        >
          <div
            className="h-full origin-left rounded-full bg-nisza"
            style={{
              transform: `scaleX(${progressFraction(score)})`,
              transition: transitionMs > 0 ? `transform ${transitionMs}ms ${RUN_EASING}` : "none",
            }}
          />
          {SCENERIES.slice(1).map((s) => (
            <span
              key={s.index}
              aria-hidden
              className="absolute top-0 h-full w-0.5 bg-card"
              style={{ left: `${(s.minScore / NISZA_MAX_SCORE) * 100}%` }}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
