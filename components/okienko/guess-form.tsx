"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { caretAfterDigits, formatGuessDigits, toGuessDigits } from "@/lib/okienko/guess-input";

interface GuessFormProps {
  unitLabel: string | null;
  /** Wysyła strzał; po sukcesie formularz znika, a odrzucona obietnica to błąd wysyłki. */
  onSubmit: (guess: number) => Promise<void>;
}

/**
 * Pole liczbowe ze spacjami tysięcznymi wstawianymi podczas pisania (rok bez spacji).
 * Enter i przycisk robią to samo. Do odpowiedzi serwera kolejne próby są ignorowane.
 */
export function GuessForm({ unitLabel, onSubmit }: GuessFormProps) {
  // `caret` to liczba cyfr przed kursorem: pozycja w tekście przesuwa się razem ze spacjami.
  const [entry, setEntry] = useState({ digits: "", caret: 0 });
  const [status, setStatus] = useState<"idle" | "pending" | "error">("idle");
  const inputRef = useRef<HTMLInputElement>(null);
  /** Blokada od razu po kliknięciu; stan `pending` działa dopiero od następnego renderu. */
  const sending = useRef(false);

  const pending = status === "pending";

  // Po wstawieniu lub usunięciu spacji przeglądarka przenosi kursor na koniec; wraca na miejsce.
  useLayoutEffect(() => {
    const input = inputRef.current;
    if (!input || document.activeElement !== input) return;
    const position = caretAfterDigits(input.value, entry.caret);
    input.setSelectionRange(position, position);
  }, [entry]);

  const submit = async () => {
    if (entry.digits === "" || sending.current) return;
    sending.current = true;
    setStatus("pending");
    try {
      await onSubmit(Number(entry.digits));
    } catch (error) {
      console.warn("Nie udało się wysłać strzału.", error);
      setStatus("error");
    } finally {
      sending.current = false;
    }
  };

  return (
    <form
      noValidate
      className="flex flex-col gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
    >
      <label className="flex h-16 items-center gap-3 rounded-xl border border-input bg-card px-4 transition-colors focus-within:border-ring focus-within:ring-2 focus-within:ring-ring/40">
        <span className="sr-only">Twój strzał</span>
        <input
          ref={inputRef}
          // type="number" nie przyjmuje spacji tysięcznych i dokłada strzałki przeglądarki.
          type="text"
          inputMode="numeric"
          name="okienko-strzal"
          value={formatGuessDigits(entry.digits, unitLabel)}
          onChange={({ target }) => {
            const beforeCaret = target.value.slice(0, target.selectionStart ?? undefined);
            setEntry({
              digits: toGuessDigits(target.value, unitLabel),
              caret: toGuessDigits(beforeCaret, unitLabel).length,
            });
            if (status === "error") setStatus("idle");
          }}
          readOnly={pending}
          autoFocus
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="send"
          data-1p-ignore
          data-lpignore="true"
          aria-describedby="okienko-status"
          placeholder="Wpisz liczbę"
          className="h-full min-w-0 flex-1 bg-transparent font-display text-2xl font-bold tabular-nums outline-none placeholder:text-xl placeholder:font-normal placeholder:text-muted-foreground"
        />
        {unitLabel && <span className="shrink-0 text-sm text-muted-foreground">{unitLabel}</span>}
      </label>

      <button
        type="submit"
        disabled={entry.digits === "" || pending}
        className="inline-flex h-12 w-full items-center justify-center rounded-full bg-foreground text-base font-semibold text-background outline-none transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:opacity-40"
      >
        {pending ? "Wysyłam…" : "Oddaj strzał"}
      </button>

      <p
        id="okienko-status"
        role="status"
        className="min-h-5 text-center text-sm leading-snug text-destructive"
      >
        {status === "error" && "Nie udało się wysłać strzału. Spróbuj ponownie."}
      </p>
    </form>
  );
}
