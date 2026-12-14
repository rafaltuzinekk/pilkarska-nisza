/** Jedno źródło prawdy o 3 grach — używane przez ekran główny i sidebar. */

export type GameId = "nisza" | "okienko" | "moreless";
export type GameStatus = "aktywna" | "wkrotce";

export interface Game {
  id: GameId;
  name: string;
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
    description: "5 pytań · 25 sekund · Celuj w najrzadszą odpowiedź",
    href: "/nisza",
    sidebarHref: "/",
    status: "aktywna",
    colorClass: { bg: "bg-nisza", text: "text-nisza" },
  },
  {
    id: "okienko",
    name: "W Okienko",
    description: "5 nietypowych liczb · Bez limitu czasu",
    href: "/w-okienko",
    status: "wkrotce",
    colorClass: { bg: "bg-okienko", text: "text-okienko" },
  },
  {
    id: "moreless",
    name: "More / Less",
    description: "3 kategorie · 15 pojedynków",
    href: "/more-less",
    status: "wkrotce",
    colorClass: { bg: "bg-moreless", text: "text-moreless" },
  },
];
