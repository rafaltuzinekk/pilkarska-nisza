"use client";

import { useEffect, useRef } from "react";
import type { NiszaFeedback } from "@/lib/nisza/game";
import type { NiszaAnswer } from "@/lib/nisza/types";
import { cn } from "@/lib/utils";

interface AnswerFormProps {
  input: string;
  suggestion: NiszaAnswer | null;
  feedback: NiszaFeedback;
  rejectCount: number;
  /** Zablokowane w fazie czytania pytania. */
  disabled: boolean;
  onInput: (value: string) => void;
  onSubmit: () => void;
}

/**
 * Pole odpowiedzi bez żadnych podpowiedzi przeglądarki. Enter i przycisk wysyłają tę samą akcję.
 * Pod polem jest linia komunikatu o stałej wysokości (brak skoków układu): sugestia do potwierdzenia
 * drugim Enterem albo informacja o odpowiedzi spoza puli (+ potrząśnięcie i zaznaczenie tekstu).
 */
export function AnswerForm({
  input,
  suggestion,
  feedback,
  rejectCount,
  disabled,
  onInput,
  onSubmit,
}: AnswerFormProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const shakeRef = useRef<HTMLDivElement>(null);

  // Po fazie czytania pole się odblokowuje i dostaje focus.
  useEffect(() => {
    if (!disabled) inputRef.current?.focus();
  }, [disabled]);

  // Odpowiedź spoza puli: zaznacz tekst (pisanie go zastąpi) i zrestartuj animację potrząśnięcia.
  useEffect(() => {
    if (rejectCount === 0) return;
    inputRef.current?.select();
    const el = shakeRef.current;
    if (!el) return;
    el.classList.remove("nisza-shake");
    void el.offsetWidth; // wymuszony reflow — bez niego przeglądarka nie odtworzy animacji ponownie
    el.classList.add("nisza-shake");
  }, [rejectCount]);

  const pending = suggestion !== null && feedback === "suggest";

  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit();
      }}
    >
      <div
        ref={shakeRef}
        className="flex gap-2"
        onAnimationEnd={(event) => event.currentTarget.classList.remove("nisza-shake")}
      >
        <input
          ref={inputRef}
          type="text"
          name="nisza-odpowiedz"
          value={input}
          onChange={(event) => onInput(event.target.value)}
          disabled={disabled}
          autoFocus
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="off"
          spellCheck={false}
          enterKeyHint="send"
          data-1p-ignore
          data-lpignore="true"
          aria-label="Twoja odpowiedź"
          aria-invalid={feedback === "rejected"}
          aria-describedby="nisza-feedback"
          placeholder={disabled ? "Za chwilę możesz pisać…" : "Wpisz odpowiedź"}
          className={cn(
            // text-base (16 px) — iOS nie przybliża strony przy focusie.
            "h-12 min-w-0 flex-1 rounded-xl border border-input bg-card px-4 text-base outline-none transition-colors placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 disabled:opacity-50",
            pending && "border-nisza focus-visible:border-nisza focus-visible:ring-nisza/30",
            feedback === "rejected" && "border-destructive focus-visible:border-destructive focus-visible:ring-destructive/30",
          )}
        />
        <button
          type="submit"
          disabled={disabled}
          className={cn(
            "h-12 shrink-0 rounded-xl px-4 text-sm font-semibold outline-none transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:opacity-40",
            pending ? "bg-nisza text-background" : "bg-foreground text-background",
          )}
        >
          {pending ? "Zatwierdź" : "Sprawdź"}
        </button>
      </div>

      <p id="nisza-feedback" aria-live="polite" className="mt-2 min-h-10 text-sm leading-snug">
        {pending && (
          <span>
            Dopasowano: <span className="font-semibold text-nisza">{suggestion.canonicalName}</span>{" "}
            <span className="text-muted-foreground">
              — wciśnij Enter ponownie (lub kliknij Zatwierdź), aby potwierdzić
            </span>
          </span>
        )}
        {feedback === "rejected" && (
          <span className="text-destructive">Brak takiej poprawnej odpowiedzi</span>
        )}
      </p>
    </form>
  );
}
