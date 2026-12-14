"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Check } from "lucide-react";
import { ActivityPanel } from "@/components/activity/activity-panel";
import { GameIcon } from "@/components/icons/game-icons";
import { Badge } from "@/components/ui/badge";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { useGameProgress } from "@/components/progress/use-game-progress";
import { useTodayKey } from "@/components/progress/use-today-key";
import { GAMES } from "@/lib/games";
import { getDayResult } from "@/lib/storage";
import { cn } from "@/lib/utils";
import type { InfoKind } from "./info-dialog";

interface AppSidebarProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onOpenInfo: (kind: InfoKind) => void;
}

export function AppSidebar({ open, onOpenChange, onOpenInfo }: AppSidebarProps) {
  const pathname = usePathname();
  const close = () => onOpenChange(false);
  const progress = useGameProgress();
  const todayKey = useTodayKey();

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="left"
        className="w-[86%] gap-0 overflow-y-auto border-border bg-background p-0 shadow-none duration-300 ease-out sm:max-w-[22rem]"
      >
        <SheetHeader className="px-5 pt-5 pb-3">
          <SheetTitle className="font-display text-lg font-extrabold tracking-tight font-condensed">
            Piłkarska Nisza
          </SheetTitle>
          <SheetDescription className="sr-only">
            Menu: gry, aktywność i informacje o projekcie
          </SheetDescription>
        </SheetHeader>

        <nav aria-label="Gry" className="px-3">
          <ul className="flex flex-col gap-1">
            {GAMES.map((game) => {
              const href = game.sidebarHref ?? game.href;
              const isActive = pathname === href || pathname === game.href;
              const soon = game.status === "wkrotce";
              const doneToday =
                progress && todayKey ? getDayResult(progress, game.id, todayKey) !== null : false;
              return (
                <li key={game.id}>
                  <Link
                    href={href}
                    onClick={close}
                    aria-current={isActive ? "page" : undefined}
                    className={cn(
                      "flex items-center gap-3 rounded-xl px-2 py-2 outline-none transition-colors hover:bg-card focus-visible:ring-2 focus-visible:ring-ring",
                      isActive && "bg-card",
                    )}
                  >
                    <span
                      className={cn(
                        "flex size-10 shrink-0 items-center justify-center rounded-lg text-background",
                        game.colorClass.bg,
                        soon && "opacity-60",
                      )}
                    >
                      <GameIcon id={game.id} className="size-6" />
                    </span>
                    <span className={cn("flex-1 font-medium", soon && "text-muted-foreground")}>
                      {game.name}
                    </span>
                    {doneToday && (
                      <Check
                        className="size-4 shrink-0 text-nisza"
                        strokeWidth={2.5}
                        aria-label="Ukończono dziś"
                        role="img"
                      />
                    )}
                    {soon && (
                      <Badge variant="outline" className="text-muted-foreground">
                        Wkrótce
                      </Badge>
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="mx-5 my-5 h-px bg-border" />

        <div className="px-5">
          <ActivityPanel progress={progress} />
        </div>

        <footer className="mt-auto flex gap-5 px-5 pt-8 pb-6 text-sm text-muted-foreground">
          {(
            [
              ["o-projekcie", "O projekcie"],
              ["kontakt", "Kontakt"],
            ] as const
          ).map(([kind, label]) => (
            <button
              key={kind}
              type="button"
              onClick={() => onOpenInfo(kind)}
              className="rounded-sm outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
            >
              {label}
            </button>
          ))}
        </footer>
      </SheetContent>
    </Sheet>
  );
}
