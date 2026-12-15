"use client";

import { useId, useState } from "react";
import { ChevronDown } from "lucide-react";
import type { NiszaRoundResult } from "@/lib/nisza/game";
import { formatPlayerPercent } from "@/lib/nisza/stats";
import type { NiszaQuestion } from "@/lib/nisza/types";
import { cn } from "@/lib/utils";
import { AnswerBrowser } from "./answer-browser";
import { TierBadge } from "./tier-badge";
import { tierStyle } from "./tier-styles";

const END_LABELS: Record<NiszaRoundResult["endReason"], string> = {
  answered: "",
  timeout: "Brak odpowiedzi",
  abandoned: "Przerwano",
};

interface SummaryRoundProps {
  round: NiszaRoundResult;
  /** Brak, gdy zapisana runda dotyczy pytania spoza edycji — wiersz się wtedy nie rozwija. */
  question: NiszaQuestion | undefined;
}

/** Wiersz rundy w podsumowaniu; kliknięcie rozwija treść pytania i wszystkie odpowiedzi. */
export function SummaryRound({ round, question }: SummaryRoundProps) {
  const [open, setOpen] = useState(false);
  const panelId = useId();

  const row = (
    <>
      <span className="w-3 shrink-0 text-sm font-semibold text-muted-foreground tabular-nums">
        {round.orderIndex}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-xs text-muted-foreground">
          {question?.hintCategory ?? "Pytanie"}
        </span>
        <span
          className={cn(
            "block leading-snug font-medium break-words",
            round.endReason !== "answered" && "text-muted-foreground",
          )}
        >
          {round.answerName ?? END_LABELS[round.endReason]}
        </span>
      </span>
      {/* Na telefonie punkty pod plakietką — długie nazwiska nie łamią się wtedy w środku słowa. */}
      <span className="flex shrink-0 flex-col items-end gap-1 sm:flex-row sm:items-center sm:gap-2.5">
        <TierBadge tier={round.tier} />
        <span
          className={cn(
            "text-right text-sm font-semibold tabular-nums sm:w-10",
            tierStyle(round.tier).text,
          )}
        >
          +{round.points}
        </span>
      </span>
    </>
  );

  if (!question) return <li className="flex items-center gap-2.5 px-4 py-3">{row}</li>;

  return (
    <li>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((value) => !value)}
        className="flex w-full items-center gap-2.5 px-4 py-3 text-left outline-none transition-colors hover:bg-secondary/50 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
      >
        {row}
        <ChevronDown
          aria-hidden
          className={cn(
            "size-4 shrink-0 text-muted-foreground transition-transform",
            open && "rotate-180",
          )}
        />
      </button>
      <div id={panelId} hidden={!open}>
        {open && <RoundDetails round={round} question={question} />}
      </div>
    </li>
  );
}

function RoundDetails({ round, question }: { round: NiszaRoundResult; question: NiszaQuestion }) {
  return (
    <div className="flex flex-col gap-3 px-4 pt-1 pb-4 text-sm">
      <p className="text-base leading-snug font-semibold text-balance">{question.prompt}</p>
      {round.priorPercent !== null && (
        <p className="text-muted-foreground">
          Tę odpowiedź podało{" "}
          <span className="font-semibold text-foreground tabular-nums">
            {formatPlayerPercent(round.priorPercent)}
          </span>{" "}
          graczy
        </p>
      )}
      <AnswerBrowser answers={question.answers} pickedId={round.answerId} />
    </div>
  );
}
