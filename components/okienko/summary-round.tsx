"use client";

import { useId, useState } from "react";
import { ChevronDown } from "lucide-react";
import type { OkienkoRound } from "@/lib/okienko/api";
import { formatMiss } from "@/lib/okienko/format";
import { scoreColor } from "@/lib/okienko/score-color";
import type { OkienkoPublicQuestion } from "@/lib/okienko/types";
import { cn } from "@/lib/utils";
import { RoundDetails } from "./round-details";

interface SummaryRoundProps {
  round: OkienkoRound;
  question: OkienkoPublicQuestion;
}

/** Wiersz pytania w podsumowaniu; kliknięcie rozwija odpowiedź, ciekawostkę i wykres. */
export function SummaryRound({ round, question }: SummaryRoundProps) {
  const [open, setOpen] = useState(false);
  const panelId = useId();

  return (
    <li>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((value) => !value)}
        className="flex w-full items-center gap-3 px-4 py-3 text-left outline-none transition-colors hover:bg-secondary/50 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
      >
        <span className="w-3 shrink-0 text-sm font-semibold text-muted-foreground tabular-nums">
          {question.orderIndex}
        </span>
        <span className="min-w-0 flex-1">
          <span className={cn("block leading-snug font-medium", !open && "line-clamp-2")}>
            {question.prompt}
          </span>
          <span className="mt-1 block text-xs text-muted-foreground">{formatMiss(round)}</span>
        </span>
        <span
          className="shrink-0 font-display text-xl font-extrabold tabular-nums"
          style={{ color: scoreColor(round.points) }}
        >
          {round.points}
          <span className="sr-only"> pkt</span>
        </span>
        <ChevronDown
          aria-hidden
          className={cn(
            "size-4 shrink-0 text-muted-foreground transition-transform",
            open && "rotate-180",
          )}
        />
      </button>
      <div id={panelId} hidden={!open}>
        {open && (
          <div className="px-4 pt-1 pb-5">
            <RoundDetails round={round} unitLabel={question.unitLabel} />
          </div>
        )}
      </div>
    </li>
  );
}
