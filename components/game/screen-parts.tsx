import type { ReactNode } from "react";

/** Części ekranu wspólne dla wszystkich trybów gry. */

export function GameShell({ children }: { children: ReactNode }) {
  return <div className="mx-auto flex w-full max-w-md flex-col px-4 py-6 md:py-10">{children}</div>;
}

export function LoadError({ onRetry }: { onRetry: () => void }) {
  return (
    <section
      role="alert"
      className="flex flex-col items-center rounded-3xl border border-border bg-card px-6 py-9 text-center"
    >
      <h1 className="font-display text-[1.75rem] leading-tight font-extrabold tracking-tight text-balance font-condensed">
        Nie udało się wczytać gry
      </h1>
      <p className="mt-3 text-muted-foreground">Sprawdź połączenie z internetem.</p>
      <button
        type="button"
        onClick={onRetry}
        className="mt-7 inline-flex h-12 w-full max-w-xs items-center justify-center rounded-full bg-foreground text-base font-semibold text-background outline-none transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card"
      >
        Spróbuj ponownie
      </button>
    </section>
  );
}

/** Tylko `npm run dev`; w wersji produkcyjnej niczego nie renderuje. */
export function DevResetButton({ onReset }: { onReset: () => void }) {
  if (process.env.NODE_ENV !== "development") return null;
  return (
    <button
      type="button"
      onClick={onReset}
      className="mx-auto mt-8 rounded-md border border-dashed border-border px-3 py-1.5 font-mono text-xs text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
    >
      [DEV] Resetuj dzisiejszą grę
    </button>
  );
}
