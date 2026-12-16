import type { OkienkoRound } from "@/lib/okienko/api";
import { scoreColor } from "@/lib/okienko/score-color";
import { OKIENKO_MAX_SCORE, type OkienkoPublicQuestion } from "@/lib/okienko/types";
import { cn } from "@/lib/utils";

interface QuestionCardProps {
  questions: readonly OkienkoPublicQuestion[];
  rounds: readonly OkienkoRound[];
  index: number;
  totalScore: number;
  /** Mniejsza treść pytania, gdy pod spodem jest już wynik. */
  compact: boolean;
}

/** Postęp gry (numer, suma punktów, 5 segmentów) i treść bieżącego pytania. */
export function QuestionCard({
  questions,
  rounds,
  index,
  totalScore,
  compact,
}: QuestionCardProps) {
  return (
    <section className="flex flex-col gap-3 rounded-2xl border border-border bg-card px-5 py-5">
      <div className="flex items-center justify-between text-sm tabular-nums">
        <span className="font-semibold">
          Pytanie {index + 1}/{questions.length}
        </span>
        <span className="text-muted-foreground">
          <span className="font-semibold text-foreground">{totalScore}</span> / {OKIENKO_MAX_SCORE}{" "}
          pkt
        </span>
      </div>

      <div aria-hidden className="flex gap-1.5">
        {questions.map((question, i) => {
          const round = rounds.find((r) => r.questionId === question.id);
          return (
            <span
              key={question.id}
              className={cn(
                "h-1.5 flex-1 rounded-full",
                i === index ? "bg-foreground/50" : "bg-secondary",
              )}
              style={round && { backgroundColor: scoreColor(round.points) }}
            />
          );
        })}
      </div>

      <h1
        className={cn(
          "mt-1 font-display font-bold tracking-tight text-balance",
          compact ? "text-lg leading-snug" : "text-[1.6rem] leading-tight",
        )}
      >
        {questions[index].prompt}
      </h1>
    </section>
  );
}
