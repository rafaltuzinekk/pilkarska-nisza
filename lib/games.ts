/** Jedno źródło prawdy o 3 grach — używane przez ekran główny i sidebar. */

/** Id gry jest kluczem zapisu postępu (lib/storage.ts), więc nie wolno go zmieniać. Adres: `href`. */
export const GAME_IDS = ["nisza", "w-okienko", "more-less"] as const;
export type GameId = (typeof GAME_IDS)[number];
export type GameStatus = "aktywna" | "wkrotce";

export interface Game {
  id: GameId;
  name: string;
  /** Krótka nazwa do kompaktowych przełączników (np. w Archiwum). */
  shortName: string;
  description: string;
  href: string;
  /** Link w sidebarze, jeśli inny niż `href` (Nisza jako gra flagowa prowadzi na stronę główną). */
  sidebarHref?: string;
  status: GameStatus;
  /** Klasy Tailwinda z kolorem rozpoznawczym gry (zdefiniowane w globals.css). */
  colorClass: { bg: string; text: string };
}

export const GAMES: readonly Game[] = [
  {
    id: "nisza",
    name: "Piłkarska Nisza",
    shortName: "Nisza",
    description: "5 pytań · 25 sekund · Celuj w najrzadszą odpowiedź",
    href: "/nisza",
    sidebarHref: "/",
    status: "aktywna",
    colorClass: { bg: "bg-nisza", text: "text-nisza" },
  },
  {
    id: "w-okienko",
    name: "W Okienko",
    shortName: "W Okienko",
    description: "5 nietypowych liczb · Bez limitu czasu",
    href: "/okienko",
    status: "aktywna",
    colorClass: { bg: "bg-okienko", text: "text-okienko" },
  },
  {
    id: "more-less",
    name: "More / Less",
    shortName: "More / Less",
    description: "3 kategorie · 15 pojedynków",
    href: "/more-less",
    status: "wkrotce",
    colorClass: { bg: "bg-moreless", text: "text-moreless" },
  },
];
