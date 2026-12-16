"use client";

import { useEffect, useEffectEvent, useRef } from "react";
import type { OkienkoRound } from "@/lib/okienko/api";
import { formatMiss } from "@/lib/okienko/format";
import { scoreColor } from "@/lib/okienko/score-color";
import { OKIENKO_MAX_POINTS, type OkienkoPublicQuestion } from "@/lib/okienko/types";
import { RoundDetails } from "./round-details";

/** Tak krótko po pokazaniu wyniku Enter to raczej drugie wciśnięcie tego, który oddał strzał. */
const ENTER_GUARD_MS = 400;
/** Tu Enter ma własne działanie. */
const INTERACTIVE = "a, button, input, [role=dialog]";

interface RoundResultProps {
  round: OkienkoRound;
  question: OkienkoPublicQuestion;
  /** Liczy się wcześniejszy strzał, a nie ten wysłany przed chwilą. */
  repeated: boolean;
  isLast: boolean;
  onNext: () => void;
}

/** Wynik pytania od razu po strzale. Dalej prowadzi przycisk albo Enter w dowolnym miejscu strony. */
export function RoundResult({ round, question, repeated, isLast, onNext }: RoundResultProps) {
  const { points } = round;
  const sectionRef = useRef<HTMLElement>(null);
  const goNext = useEffectEvent(onNext);

  useEffect(() => {
    // Czytnik ekranu od razu odczytuje wynik; pole, które miało focus, właśnie zniknęło.
    sectionRef.current?.focus({ preventScroll: true });
    const shownAt = performance.now();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Enter" || event.repeat) return;
      if (performance.now() - shownAt < ENTER_GUARD_MS) return;
      if (event.target instanceof Element && event.target.closest(INTERACTIVE)) return;
      goNext();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <>
      <section
        ref={sectionRef}
        tabIndex={-1}
        aria-label="Wynik pytania"
        className="flex flex-col items-center gap-5 rounded-2xl border bg-card px-4 pt-6 pb-5 outline-none"
        style={{
          borderColor: scoreColor(points, 0.35),
          backgroundImage: `radial-gradient(ellipse 90% 16rem at 50% 0, ${scoreColor(points, 0.16)}, transparent)`,
        }}
      >
        <div className="text-center">
          <p className="font-display leading-none font-extrabold tracking-tight tabular-nums font-condensed">
            <span className="text-[5rem]" style={{ color: scoreColor(points) }}>
              {points}
            </span>
            <span className="text-xl text-muted-foreground"> / {OKIENKO_MAX_POINTS} pkt</span>
          </p>
          <p className="mt-2 text-lg font-semibold">{formatMiss(round)}</p>
          {repeated && (
            <p className="mt-1 text-sm text-muted-foreground">
              Na to pytanie był już strzał. Liczy się pierwszy.
            </p>
          )}
        </div>
        <RoundDetails round={round} unitLabel={question.unitLabel} />
      </section>

      <div className="sticky bottom-0 -mx-4 bg-linear-to-t from-background from-70% to-transparent px-4 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <button
          type="button"
          onClick={onNext}
          className="inline-flex h-12 w-full items-center justify-center rounded-full bg-foreground text-base font-semibold text-background outline-none transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
        >
          {isLast ? "Zobacz podsumowanie" : "Następne pytanie"}
        </button>
      </div>
    </>
  );
}
