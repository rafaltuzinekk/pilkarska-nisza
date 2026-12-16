import { OKIENKO_MAX_SCORE, OKIENKO_QUESTION_COUNT } from "@/lib/okienko/types";
import { formatDateKey } from "@/lib/time";

interface OkienkoIntroProps {
  editionNumber: number;
  dateKey: string;
  onStart: () => void;
}

export function OkienkoIntro({ editionNumber, dateKey, onStart }: OkienkoIntroProps) {
  return (
    <section className="flex flex-col items-center rounded-3xl border border-border bg-card px-6 py-9 text-center">
      <h1 className="font-display text-[2.25rem] leading-none font-extrabold tracking-tight font-condensed">
        W Okienko
      </h1>
      <p className="mt-3 text-sm text-muted-foreground tabular-nums">
        Edycja #{editionNumber} · {formatDateKey(dateKey)}
      </p>
      <p className="mt-5 text-balance">
        {OKIENKO_QUESTION_COUNT} pytań liczbowych · Celuj w samo okienko · Maks.{" "}
        {OKIENKO_MAX_SCORE} pkt
      </p>
      <p className="mt-3 max-w-[34ch] text-sm text-muted-foreground">
        Jeden strzał na pytanie, bez limitu czasu. Im bliżej prawdy, tym więcej punktów.
      </p>
      <button
        type="button"
        onClick={onStart}
        className="mt-7 inline-flex h-12 w-full max-w-xs items-center justify-center rounded-full bg-foreground text-base font-semibold text-background outline-none transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card"
      >
        Rozpocznij
      </button>
    </section>
  );
}
