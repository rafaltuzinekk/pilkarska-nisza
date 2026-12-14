/**
 * Figurka piłkarza (widok z boku, biegnie w prawo). Czysto prezentacyjna:
 * `state` mówi tylko, czy ma stać, czy biec — scena decyduje kiedy.
 * Animacja biegu to klasy `nisza-*` z app/globals.css (wyłączone przy prefers-reduced-motion).
 * W Fazie 6 ten sam kontrakt obsłuży arkusz pixel-art (`steps()` na `background-position`).
 */

import { cn } from "@/lib/utils";

export type PlayerState = "idle" | "run";

const SKIN = "#e0b893";
const SKIN_BACK = "#c49f7c";
const SHIRT = "#f2f1ec";
const SOCK = "#4fb477";
const SOCK_BACK = "#3a8a5b";
const SHORTS = "#2c2c2c";
const BOOT = "#141414";
const GOLD = "#f0b429";

/** Noga od biodra (15, 26) do buta; obrót wokół biodra. */
function Leg({ className, back }: { className: string; back?: boolean }) {
  return (
    <g className={className} style={{ transformOrigin: "15px 26px" }}>
      <path d="M15 26.5V31" stroke={back ? SKIN_BACK : SKIN} strokeWidth="2.6" strokeLinecap="round" />
      <path d="M15 31V36.2" stroke={back ? SOCK_BACK : SOCK} strokeWidth="2.8" />
      <path d="M13.4 36.2H17.6Q19.4 36.4 19.2 38H13.4Z" fill={BOOT} />
    </g>
  );
}

/** Ręka od barku (15.5, 14); obrót wokół barku. */
function Arm({ className, back }: { className: string; back?: boolean }) {
  return (
    <g className={className} style={{ transformOrigin: "15.5px 14px" }}>
      <path d="M15.5 15V21.5" stroke={back ? SKIN_BACK : SKIN} strokeWidth="2.2" strokeLinecap="round" />
      <path d="M15.5 13.8V16.6" stroke={back ? "#d6d5cf" : SHIRT} strokeWidth="3" strokeLinecap="round" />
    </g>
  );
}

export function PlayerSprite({ state, golden = false }: { state: PlayerState; golden?: boolean }) {
  return (
    <svg
      viewBox="0 0 32 40"
      overflow="visible"
      className={cn("h-full w-full", state === "run" && "nisza-running")}
      aria-hidden
    >
      <ellipse cx="17" cy="38.6" rx="9" ry="1.3" fill="#000" opacity="0.35" />
      <g className="nisza-body">
        <Arm className="nisza-arm-b" back />
        <Leg className="nisza-leg-b" back />
        <rect x="10.5" y="23" width="9.5" height="5" rx="1.5" fill={SHORTS} />
        <Leg className="nisza-leg-a" />
        <rect x="10.5" y="11.5" width="10" height="12.5" rx="2.6" fill={SHIRT} />
        <rect x="10.5" y="11.5" width="2.2" height="12.5" rx="1" fill={SOCK} />
        <path d="M14.5 11.6H17.5" stroke={SOCK} strokeWidth="1.2" />
        <Arm className="nisza-arm-a" />
        <circle cx="16" cy="7.2" r="4.3" fill={SKIN} />
        <path d="M11.8 6.6A4.3 4.3 0 0 1 20.2 5.6Q16.6 4.6 11.8 6.6Z" fill="#2a2522" />
      </g>
      <g className="nisza-ball">
        <circle cx="24.5" cy="36" r="2.9" fill={golden ? GOLD : SHIRT} stroke="#121212" strokeWidth="0.5" />
        <path d="M24.5 34.9L25.5 35.6L25.1 36.8H23.9L23.5 35.6Z" fill="#121212" />
      </g>
    </svg>
  );
}
