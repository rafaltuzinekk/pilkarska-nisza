import type { SVGProps } from "react";
import type { GameId } from "@/lib/games";

type IconProps = SVGProps<SVGSVGElement>;

const base: IconProps = {
  viewBox: "0 0 48 48",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2.5,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  "aria-hidden": true,
};

/** Pole karne z góry: linia bramkowa, „szesnastka”, „piątka”, punkt karny i łuk. */
export function NiszaIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M4 10h40" />
      <path d="M10 10v20h28V10" />
      <path d="M18 10v7h12v-7" />
      <circle cx="24" cy="24" r="1.6" fill="currentColor" stroke="none" />
      <path d="M18.5 30a7 7 0 0 0 11 0" />
    </svg>
  );
}

/** Bramka z siatką i piłką w górnym rogu — „w okienko”. */
export function OkienkoIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <g strokeWidth={1.25} opacity={0.45}>
        <path d="M7 21h34M7 30h34M16 13v27M25 13v27" />
      </g>
      <path d="M2 40h44" />
      <path d="M7 40V12h34v28" />
      <circle cx="34" cy="19" r="4.5" fill="currentColor" stroke="none" />
    </svg>
  );
}

/** Dwie strzałki: więcej / mniej. */
export function MoreLessIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M16 38V10M8 18l8-8 8 8" />
      <path d="M32 10v28M24 30l8 8 8-8" />
    </svg>
  );
}

const ICONS: Record<GameId, (props: IconProps) => React.JSX.Element> = {
  nisza: NiszaIcon,
  "w-okienko": OkienkoIcon,
  "more-less": MoreLessIcon,
};

export function GameIcon({ id, ...props }: IconProps & { id: GameId }) {
  const Icon = ICONS[id];
  return <Icon {...props} />;
}
