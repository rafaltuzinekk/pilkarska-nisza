import Link from "next/link";
import { GameIcon } from "@/components/icons/game-icons";
import type { Game } from "@/lib/games";
import { cn } from "@/lib/utils";

/** Główna, wyśrodkowana karta gry flagowej: ikona → tytuł → opis → „Graj”. */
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

      <Link
        href={game.href}
        className="mt-7 inline-flex h-12 w-full max-w-xs items-center justify-center rounded-full bg-foreground text-base font-semibold text-background outline-none transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card"
      >
        Graj
      </Link>
    </section>
  );
}
