import { NISZA_TIERS, type NiszaTier } from "@/lib/nisza/types";
import { cn } from "@/lib/utils";
import { tierStyle } from "./tier-styles";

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
        tierStyle(tier).badge,
        className,
      )}
    >
      {tier ? NISZA_TIERS[tier].label : "Bez punktów"}
    </span>
  );
}
