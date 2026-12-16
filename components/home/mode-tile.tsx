import Link from "next/link";
import { GameIcon } from "@/components/icons/game-icons";
import { Badge } from "@/components/ui/badge";
import type { Game } from "@/lib/games";
import { cn } from "@/lib/utils";
import { ModeTileStatus } from "./mode-tile-status";

/** Kompaktowy kafelek pobocznego trybu (sekcja „Inne tryby”). */
export function ModeTile({ game }: { game: Game }) {
  const soon = game.status === "wkrotce";

  return (
    <Link
      href={game.href}
      className="flex flex-col items-start gap-3 rounded-2xl border border-border bg-card p-4 outline-none transition-colors hover:bg-secondary focus-visible:ring-2 focus-visible:ring-ring"
    >
      <span
        className={cn(
          "flex size-10 items-center justify-center rounded-lg text-background",
          game.colorClass.bg,
          soon && "opacity-60",
        )}
      >
        <GameIcon id={game.id} className="size-6" />
      </span>
      <span className="flex flex-col items-start gap-1.5">
        <span className={cn("font-medium leading-tight", soon && "text-muted-foreground")}>
          {game.name}
        </span>
        {soon ? (
          <Badge variant="outline" className="text-muted-foreground">
            Wkrótce
          </Badge>
        ) : (
          <ModeTileStatus gameId={game.id} />
        )}
      </span>
    </Link>
  );
}
