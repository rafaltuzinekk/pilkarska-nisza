"use client";

import { useState, type ReactNode } from "react";
import { Search } from "lucide-react";
import { filterAnswers, formatPlayerPercent, tierCounts } from "@/lib/nisza/stats";
import { NISZA_TIERS, type NiszaAnswer, type NiszaTier } from "@/lib/nisza/types";
import { cn } from "@/lib/utils";
import { TIER_STYLES } from "./tier-styles";

interface AnswerBrowserProps {
  answers: readonly NiszaAnswer[];
  /** Odpowiedź gracza w tej rundzie; `null`, gdy jej nie było. */
  pickedId: string | null;
}

/** Wszystkie odpowiedzi pytania: zakładki progów, wyszukiwarka i przewijana lista. */
export function AnswerBrowser({ answers, pickedId }: AnswerBrowserProps) {
  const [tier, setTier] = useState<NiszaTier | null>(null);
  const [query, setQuery] = useState("");

  const counts = tierCounts(answers);
  const poolSize = counts.find((c) => c.tier === tier)?.count ?? answers.length;
  const visible = filterAnswers(answers, { tier, query });

  return (
    <div className="flex flex-col gap-3">
      <div
        role="group"
        aria-label="Filtruj według progu"
        // Na telefonie jeden rząd przewijany w bok aż do krawędzi karty, od sm zawijany.
        className="-mx-4 flex gap-1.5 overflow-x-auto px-4 py-0.5 [scrollbar-width:none] sm:flex-wrap"
      >
        <TierTab active={tier === null} onClick={() => setTier(null)}>
          Wszystkie ({answers.length})
        </TierTab>
        {counts.map((c) => (
          <TierTab
            key={c.tier}
            active={tier === c.tier}
            onClick={() => setTier(c.tier)}
            className={TIER_STYLES[c.tier].text}
          >
            {NISZA_TIERS[c.tier].label} ({c.count})
          </TierTab>
        ))}
      </div>

      <label className="relative block">
        <span className="sr-only">Szukaj odpowiedzi</span>
        <Search
          aria-hidden
          className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
        />
        <input
          type="text"
          inputMode="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={`Szukaj wśród ${poolSize} odpowiedzi`}
          autoComplete="off"
          spellCheck={false}
          className="h-11 w-full rounded-xl border border-input bg-background/50 pr-3 pl-9 text-base outline-none transition-colors placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40"
        />
      </label>

      {visible.length > 0 ? (
        <ul
          // Nowy filtr pokazuje listę od początku.
          key={`${tier}:${query}`}
          aria-label="Odpowiedzi"
          tabIndex={0}
          className="relative max-h-72 divide-y divide-border overflow-y-auto rounded-xl bg-background/50 outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {visible.map((answer) => (
            <AnswerRow key={answer.id} answer={answer} picked={answer.id === pickedId} />
          ))}
        </ul>
      ) : (
        <p className="rounded-xl bg-background/50 px-3 py-5 text-center text-muted-foreground">
          Brak pasujących odpowiedzi
        </p>
      )}
    </div>
  );
}

interface TierTabProps {
  active: boolean;
  onClick: () => void;
  className?: string;
  children: ReactNode;
}

function TierTab({ active, onClick, className, children }: TierTabProps) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "h-9 shrink-0 rounded-full border px-3 text-[0.8125rem] font-semibold whitespace-nowrap tabular-nums outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring",
        active ? "border-current bg-secondary" : "border-border hover:bg-secondary/60",
        className,
      )}
    >
      {children}
    </button>
  );
}

function AnswerRow({ answer, picked }: { answer: NiszaAnswer; picked: boolean }) {
  const style = TIER_STYLES[answer.tier];
  return (
    <li className={cn("flex items-center gap-2.5 px-3 py-2.5", picked && "bg-foreground/10")}>
      <span aria-hidden className={cn("size-2.5 shrink-0 rounded-full", style.dot)} />
      <span className="sr-only">{NISZA_TIERS[answer.tier].label}:</span>
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 leading-snug font-medium">
          <span className="min-w-0 break-words">{answer.canonicalName}</span>
          {picked && (
            <span className="rounded-full bg-foreground px-2 py-0.5 text-[0.6875rem] leading-tight font-semibold whitespace-nowrap text-background">
              Twój wybór
            </span>
          )}
        </p>
        {answer.note && (
          <p className="mt-0.5 text-xs leading-snug text-muted-foreground">{answer.note}</p>
        )}
      </div>
      <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
        {formatPlayerPercent(answer.priorPercent)}
      </span>
      <span className={cn("w-9 shrink-0 text-right font-semibold tabular-nums", style.text)}>
        +{answer.points}
      </span>
    </li>
  );
}
