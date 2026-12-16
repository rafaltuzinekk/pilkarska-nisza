import type { OkienkoRound } from "@/lib/okienko/api";
import { formatWithUnit } from "@/lib/okienko/format";
import { GuessDistribution } from "./guess-distribution";

interface RoundDetailsProps {
  round: OkienkoRound;
  unitLabel: string | null;
}

/** Odsłonięta odpowiedź: obie liczby, ciekawostka i wykres. Po strzale i w podsumowaniu. */
export function RoundDetails({ round, unitLabel }: RoundDetailsProps) {
  return (
    <div className="flex w-full flex-col gap-4">
      <dl className="grid grid-cols-2 gap-2 text-center">
        <ValueBox label="Poprawna odpowiedź" value={formatWithUnit(round.correctValue, unitLabel)} />
        <ValueBox label="Twój strzał" value={formatWithUnit(round.guess, unitLabel)} />
      </dl>
      {round.note && (
        <p className="text-sm leading-relaxed text-pretty text-muted-foreground">{round.note}</p>
      )}
      <GuessDistribution round={round} unitLabel={unitLabel} />
    </div>
  );
}

/** Dłuższy tekst nie mieści się na telefonie w jednym wierszu. */
const MAX_UNBROKEN_LENGTH = 18;

function ValueBox({ label, value }: { label: string; value: string }) {
  // Twarde spacje trzymają liczbę w całości. Bardzo długa może się złamać, ale między tysiącami.
  const text = value.length > MAX_UNBROKEN_LENGTH ? value.replace(/\s/g, " ") : value;

  return (
    <div className="flex min-w-0 flex-col items-center gap-1 rounded-xl bg-background/50 px-2 py-3">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="max-w-full font-display text-lg leading-tight font-bold text-balance break-words tabular-nums">
        {text}
      </dd>
    </div>
  );
}
