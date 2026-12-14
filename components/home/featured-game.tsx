import { GameIcon } from "@/components/icons/game-icons";
import type { Game } from "@/lib/games";
import { cn } from "@/lib/utils";
import { FeaturedGameAction } from "./featured-game-action";

/** Główna, wyśrodkowana karta gry flagowej: ikona → tytuł → opis → „Graj” / „Zobacz wynik”. */
export function FeaturedGame({ game }: { game: Game }) {
  return (
    <section className="flex w-full flex-col items-center rounded-3xl border border-border bg-card p-7 text-center md:p-9">
      <div
        className={cn(
          "flex size-20 items-center justify-center rounded-2xl text-background",
          game.colorClass.bg,
        )}
      >
        <GameIcon id={game.id} className="size-12" />
      </div>

      <h1 className="mt-6 font-display text-[2.5rem] leading-none font-extrabold tracking-tight font-condensed">
        {game.name}
      </h1>
      <p className="mt-3 max-w-[30ch] text-[0.9375rem] leading-snug text-muted-foreground">
        {game.description}
      </p>

      <FeaturedGameAction gameId={game.id} href={game.href} />
    </section>
  );
}
