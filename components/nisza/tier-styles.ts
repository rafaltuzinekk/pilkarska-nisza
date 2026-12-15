import type { NiszaTier } from "@/lib/nisza/types";

export interface TierStyle {
  /** Plakietka z nazwą progu. */
  badge: string;
  /** Napis „+X pkt” i nazwa progu na zakładce. */
  text: string;
  /** Obramowanie karty wyniku rundy. */
  border: string;
  /** Kafelek rundy na karcie podsumowania. */
  tile: string;
  /** Kropka progu na liście odpowiedzi. */
  dot: string;
}

/**
 * Jedyne miejsce z kolorami progów w interfejsie: szary → zielony → niebieski →
 * pomarańczowy → złoty. Odpowiedniki emoji do schowka: TIER_EMOJI w lib/nisza/stats.ts.
 * Klasy muszą być zapisane w całości, bo Tailwind wyszukuje je w tekście pliku.
 */
export const TIER_STYLES: Record<NiszaTier, TierStyle> = {
  TRYBUNA: {
    badge: "bg-trybuna/15 text-trybuna",
    text: "text-trybuna",
    border: "border-trybuna/50",
    tile: "bg-trybuna/20 text-trybuna",
    dot: "bg-trybuna",
  },
  LAWKA: {
    badge: "bg-nisza/15 text-nisza",
    text: "text-nisza",
    border: "border-nisza/60",
    tile: "bg-nisza/20 text-nisza",
    dot: "bg-nisza",
  },
  WYJSCIOWA_11: {
    badge: "bg-moreless/15 text-moreless",
    text: "text-moreless",
    border: "border-moreless/60",
    tile: "bg-moreless/20 text-moreless",
    dot: "bg-moreless",
  },
  KAPITAN: {
    badge: "bg-kapitan/15 text-kapitan",
    text: "text-kapitan",
    border: "border-kapitan/60",
    tile: "bg-kapitan/20 text-kapitan",
    dot: "bg-kapitan",
  },
  ZLOTA_PILKA: {
    badge: "bg-okienko text-background shadow-[0_0_18px_rgba(240,180,41,0.45)]",
    text: "text-okienko",
    border: "border-okienko/60",
    tile: "bg-okienko text-background shadow-[0_0_14px_rgba(240,180,41,0.35)]",
    dot: "bg-okienko shadow-[0_0_8px_rgba(240,180,41,0.6)]",
  },
};

/** Runda bez punktów (brak odpowiedzi lub przerwana). */
export const NO_TIER_STYLE: TierStyle = {
  badge: "bg-muted text-muted-foreground",
  text: "text-muted-foreground",
  border: "border-border",
  tile: "bg-muted text-muted-foreground",
  dot: "bg-muted",
};

export function tierStyle(tier: NiszaTier | null): TierStyle {
  return tier ? TIER_STYLES[tier] : NO_TIER_STYLE;
}
