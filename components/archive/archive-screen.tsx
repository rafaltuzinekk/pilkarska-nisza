"use client";

import { useState } from "react";
import { Flame, Lock } from "lucide-react";
import { useNow } from "@/components/activity/use-now";
import { InfoDialog } from "@/components/layout/info-dialog";
import { useGameProgress } from "@/components/progress/use-game-progress";
import { GAMES, type Game, type GameId } from "@/lib/games";
import { computeGameStats, computeStreak, playedDateKeys } from "@/lib/storage";
import {
  WEEKDAYS_MONDAY_FIRST_PL,
  formatDayCount,
  warsawDateKey,
  warsawMonthGrid,
} from "@/lib/time";
import { cn } from "@/lib/utils";

/** 6 tygodni × 7 dni — stała wysokość siatki niezależnie od miesiąca (brak skoków układu). */
const GRID_CELLS = 42;

/** Ekran /archiwum: wybór gry, seria, statystyki z localStorage i zablokowany kalendarz miesiąca. */
export function ArchiveScreen() {
  const [gameId, setGameId] = useState<GameId>("nisza");
  const [infoOpen, setInfoOpen] = useState(false);
  const progress = useGameProgress();
  const now = useNow(30_000);

  const game = GAMES.find((g) => g.id === gameId) ?? GAMES[0];
  const played = progress ? playedDateKeys(progress, gameId) : null;
  const streak = played && now ? computeStreak(played, warsawDateKey(now)) : null;
  const stats = progress ? computeGameStats(progress, gameId) : null;

  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-4 px-4 py-8 md:py-14">
      <header className="flex items-center justify-between gap-3">
        <h1 className="font-display text-[2rem] leading-none font-extrabold tracking-tight font-condensed">
          Archiwum
        </h1>
        <span
          className="inline-flex h-9 items-center gap-1.5 rounded-full border border-border bg-card px-3 text-sm font-semibold tabular-nums"
          aria-label={streak === null ? "Seria" : `Seria: ${formatDayCount(streak)}`}
          title="Bieżąca seria"
        >
          <Flame
            className={cn("size-4", streak ? "text-okienko" : "text-muted-foreground")}
            aria-hidden
          />
          {streak ?? "–"}
        </span>
      </header>

      <GameSwitcher value={gameId} onChange={setGameId} />

      <section
        aria-label={`Statystyki: ${game.name}`}
        className="grid grid-cols-3 divide-x divide-border rounded-2xl border border-border bg-card py-4"
      >
        <Stat label="Rozegrane" value={stats ? String(stats.played) : "—"} />
        <Stat label="Średni wynik" value={formatScore(stats?.averageScore)} />
        <Stat label="Najlepszy wynik" value={formatScore(stats?.bestScore)} />
      </section>

      <LockedCalendar
        now={now}
        game={game}
        played={played}
        onUnlock={() => setInfoOpen(true)}
      />

      <InfoDialog kind={infoOpen ? "archiwum" : null} onClose={() => setInfoOpen(false)} />
    </div>
  );
}

function formatScore(value: number | null | undefined): string {
  return value === null || value === undefined ? "—" : String(value);
}

function GameSwitcher({ value, onChange }: { value: GameId; onChange: (id: GameId) => void }) {
  return (
    <div
      role="group"
      aria-label="Wybierz grę"
      className="grid grid-cols-3 gap-1 rounded-full border border-border bg-card p-1"
    >
      {GAMES.map((g) => {
        const active = g.id === value;
        return (
          <button
            key={g.id}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(g.id)}
            className={cn(
              "flex h-9 items-center justify-center gap-1.5 rounded-full px-2 text-[0.8125rem] font-medium whitespace-nowrap outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring",
              active ? "bg-secondary text-foreground" : "text-muted-foreground hover:text-foreground",
            )}
          >
            <span
              className={cn("size-2 shrink-0 rounded-full", g.colorClass.bg, !active && "opacity-50")}
              aria-hidden
            />
            {g.shortName}
          </button>
        );
      })}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col items-center gap-1 px-2 text-center">
      <span className="font-display text-2xl leading-none font-bold tabular-nums">{value}</span>
      <span className="text-xs leading-tight text-muted-foreground">{label}</span>
    </div>
  );
}

interface LockedCalendarProps {
  now: Date | null;
  game: Game;
  played: ReadonlySet<string> | null;
  onUnlock: () => void;
}

/** Kalendarz bieżącego miesiąca (czas polski) — rozmyty, z nakładką „Odblokuj pełne Archiwum”. */
function LockedCalendar({ now, game, played, onUnlock }: LockedCalendarProps) {
  const grid = now ? warsawMonthGrid(now) : null;
  const leading = grid?.leadingBlanks ?? 0;
  const trailing = GRID_CELLS - leading - (grid?.days.length ?? 0);

  return (
    <section
      aria-labelledby="archiwum-kalendarz"
      className="relative overflow-hidden rounded-2xl border border-border bg-card p-4"
    >
      <div className="pointer-events-none select-none blur-[3px] opacity-60" aria-hidden>
        <p className="mb-3 text-sm font-semibold capitalize">
          {grid ? `${grid.monthName} ${grid.year}` : " "}
        </p>
        <div className="grid grid-cols-7 gap-1.5 text-center">
          {WEEKDAYS_MONDAY_FIRST_PL.map((w) => (
            <span key={w} className="text-[0.6875rem] text-muted-foreground">
              {w}
            </span>
          ))}
          {Array.from({ length: leading }, (_, i) => (
            <span key={`lead-${i}`} className="aspect-square" />
          ))}
          {grid?.days.map((d) => {
            const done = played?.has(d.key) ?? false;
            return (
              <span
                key={d.key}
                className={cn(
                  "flex aspect-square items-center justify-center rounded-full text-[0.8125rem] tabular-nums",
                  done
                    ? cn(game.colorClass.bg, "font-semibold text-background")
                    : "bg-secondary text-muted-foreground",
                  d.isToday && !done && "ring-1 ring-foreground/40",
                )}
              >
                {d.day}
              </span>
            );
          })}
          {Array.from({ length: trailing }, (_, i) => (
            <span key={`trail-${i}`} className="aspect-square" />
          ))}
        </div>
      </div>

      <div className="absolute inset-0 flex items-center justify-center p-4">
        <div className="flex max-w-[17rem] flex-col items-center gap-2 rounded-2xl border border-border bg-card/95 px-5 py-6 text-center shadow-lg shadow-black/40">
          <span className="flex size-10 items-center justify-center rounded-full bg-secondary">
            <Lock className="size-[1.125rem]" aria-hidden />
          </span>
          <h2 id="archiwum-kalendarz" className="mt-1 font-display text-lg leading-tight font-bold">
            Odblokuj pełne Archiwum
          </h2>
          <p className="text-sm leading-snug text-muted-foreground">
            Graj w pytania z poprzednich dni — dostęp pojawi się po dodaniu kont.
          </p>
          <button
            type="button"
            onClick={onUnlock}
            className="mt-2 inline-flex h-10 items-center justify-center rounded-full bg-foreground px-6 text-sm font-semibold text-background outline-none transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card"
          >
            Wkrótce
          </button>
        </div>
      </div>
    </section>
  );
}
