import { NISZA_TIERS, type NiszaTier } from "@/lib/nisza/types";
import { cn } from "@/lib/utils";

/** Kolory progów: od wyciszonej Trybuny po świecącą Złotą Piłkę. */
const TIER_CLASSES: Record<NiszaTier, string> = {
  TRYBUNA: "bg-[#333331] text-[#d9d8d2]",
  LAWKA: "bg-moreless/15 text-moreless",
  WYJSCIOWA_11: "bg-nisza/15 text-nisza",
  KAPITAN: "bg-[#f08a3c]/15 text-[#f5a061]",
  ZLOTA_PILKA: "bg-okienko text-background shadow-[0_0_18px_rgba(240,180,41,0.45)]",
};

interface TierBadgeProps {
  /** `null` — brak odpowiedzi (0 pkt). */
  tier: NiszaTier | null;
  className?: string;
}

export function TierBadge({ tier, className }: TierBadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex h-6 shrink-0 items-center rounded-full px-2.5 text-xs font-semibold whitespace-nowrap",
        tier ? TIER_CLASSES[tier] : "bg-muted text-muted-foreground",
        className,
      )}
    >
      {tier ? NISZA_TIERS[tier].label : "Bez punktów"}
    </span>
  );
}
