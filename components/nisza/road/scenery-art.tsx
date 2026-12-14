/**
 * Grafika „Drogi na Stadion” — jedyne miejsce, które wie, JAK wyglądają scenerie.
 *
 * Kontrakt warstw (ważny przy podmianie na arkusze pixel-art w Fazie 6):
 * - `Backdrop` wypełnia przydzielony prostokąt tła (`absolute inset-0`), dół = linia horyzontu;
 * - `Turf` wypełnia pas murawy (`absolute inset-0`) i może ustawiać własne rekwizyty w procentach;
 * - `sky` i `turf` to kolory bazowe, z których scena składa ciągłe przejścia między sceneriami.
 * Żaden element nie wie nic o kamerze ani punktach — to robi `road-scene.tsx`.
 *
 * Styl: płaskie, retro-wektorowe sylwetki w ciemnych tonach + akcenty murawy (#4FB477) i złota (#F0B429).
 * SVG tła mają `overflow: visible`: elementy ciągłe (pagórki, las, trybuny) wychodzą poza viewBox,
 * więc wypełniają też szersze odcinki; nadmiar przycina sam slot sceny.
 */

import type { ComponentType, ReactNode } from "react";

export interface SceneryArt {
  /** Kolor nieba za scenerią. */
  sky: string;
  /** Kolor bazowy murawy. */
  turf: string;
  Backdrop: ComponentType;
  Turf: ComponentType;
}

const GOLD = "#f0b429";
const GREEN = "#4fb477";
const CHALK = "#f2f1ec";
const RED = "#e5534b";

/** Zakres x elementów ciągłych (poza viewBox 0–250). */
const X_FROM = -320;
const X_TO = 570;

/** Deterministyczny „losowy” ułamek 0..1 — stały układ drzew, kibiców i gwiazd. */
function noise(i: number): number {
  const x = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

function range(from: number, to: number, step: number): number[] {
  const out: number[] = [];
  for (let x = from; x <= to; x += step) out.push(x);
  return out;
}

const r1 = (n: number) => Math.round(n * 10) / 10;

function Art({ children }: { children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 250 100"
      preserveAspectRatio="xMidYMax meet"
      overflow="visible"
      className="absolute inset-0 h-full w-full"
      aria-hidden
    >
      {children}
    </svg>
  );
}

/** Siatka (płot, klatka Orlika) jako jedna ścieżka. */
function netPath(top: number, bottom: number, step: number): string {
  const vertical = range(X_FROM, X_TO, step).map((x) => `M${x} ${top}V${bottom}`);
  const horizontal = range(top, bottom, step).map((y) => `M${X_FROM} ${y}H${X_TO}`);
  return [...vertical, ...horizontal].join("");
}

/** Rząd sosen: jeden path z trójkątów o zmiennej wysokości. */
function pinesPath(baseY: number, minH: number, maxH: number, step: number, seed: number): string {
  return range(X_FROM, X_TO, step)
    .map((x, i) => {
      const h = r1(minH + noise(seed + i) * (maxH - minH));
      const w = r1(step * 0.75 + noise(seed + i + 50) * step * 0.4);
      return `M${x - w} ${baseY}L${x} ${r1(baseY - h)}L${x + w} ${baseY}Z`;
    })
    .join("");
}

/** Kibice: drobne kwadraty w rzędach trybuny, kolory z palety o niskim kryciu. */
function crowd(x0: number, x1: number, rows: number[], seed: number, palette: string[]) {
  const out: ReactNode[] = [];
  rows.forEach((y, row) => {
    range(x0, x1, 3.4).forEach((x, i) => {
      const n = noise(seed + row * 997 + i);
      if (n < 0.18) return;
      out.push(
        <rect
          key={`${row}-${i}`}
          x={r1(x + n)}
          y={y}
          width="1.8"
          height="1.8"
          fill={palette[Math.floor(n * palette.length) % palette.length]}
          opacity={r1(0.35 + n * 0.4)}
        />,
      );
    });
  });
  return out;
}

/** Wieża oświetleniowa z panelem lamp. */
function Floodlight({ x, top, panel = 16 }: { x: number; top: number; panel?: number }) {
  return (
    <g>
      <path d={`M${x} 100V${top + 6}`} stroke="#3a3f4a" strokeWidth="2" />
      <rect x={x - panel / 2} y={top} width={panel} height="7" rx="1" fill="#3a3f4a" />
      {range(0, 3, 1).map((i) => (
        <rect
          key={i}
          x={r1(x - panel / 2 + 1.5 + i * ((panel - 3) / 4))}
          y={top + 1.5}
          width={r1((panel - 3) / 4 - 1)}
          height="4"
          fill={CHALK}
          opacity="0.9"
        />
      ))}
    </g>
  );
}

// ─── 1. Łąka ────────────────────────────────────────────────────────────────

const MEADOW_HILLS_FAR = `M${X_FROM} 100V80Q-250 66-180 76T-40 72T80 68T200 76T330 70T460 77T${X_TO} 74V100Z`;
const MEADOW_HILLS_NEAR = `M${X_FROM} 100V90Q-200 82-90 88T120 86T300 90T${X_TO} 88V100Z`;

function Tree({ x, scale = 1, dark = false }: { x: number; scale?: number; dark?: boolean }) {
  const crown = dark ? "#26402f" : "#2f4d3a";
  return (
    <g transform={`translate(${x} 92) scale(${scale})`}>
      <rect x="-1.4" y="-16" width="2.8" height="16" fill="#3a332b" />
      <circle cx="0" cy="-24" r="10" fill={crown} />
      <circle cx="-7" cy="-17" r="6.5" fill={crown} />
      <circle cx="7" cy="-18" r="7" fill={crown} />
    </g>
  );
}

function MeadowBackdrop() {
  return (
    <Art>
      <circle cx="190" cy="36" r="7" fill={GOLD} opacity="0.3" />
      <path d={MEADOW_HILLS_FAR} fill="#223029" />
      <Tree x={-130} scale={0.8} dark />
      <Tree x={40} />
      <Tree x={60} scale={0.7} dark />
      <path d="M208 92L218 60L228 92Z" fill="#24392c" />
      <rect x="217" y="88" width="2.4" height="5" fill="#3a332b" />
      <Tree x={360} scale={0.85} />
      <path d={MEADOW_HILLS_NEAR} fill="#283a30" />
    </Art>
  );
}

function MeadowTurf() {
  return (
    <>
      {/* nierówna trawa na krawędzi */}
      <svg viewBox="0 0 100 4" preserveAspectRatio="none" className="absolute inset-x-0 top-0 h-1.5 w-full" aria-hidden>
        <path
          d={`M0 4${range(0, 100, 2).map((x, i) => `L${x} ${i % 2 ? 0.5 : 2.6}`).join("")}L100 4Z`}
          fill="#335a3e"
        />
      </svg>
      {[12, 31, 58, 83].map((left, i) => (
        <span
          key={left}
          className="absolute size-1 rounded-full"
          style={{ left: `${left}%`, top: `${30 + (i % 2) * 28}%`, background: i % 2 ? GOLD : CHALK, opacity: 0.55 }}
        />
      ))}
      <BackpackGoal left="44%" />
    </>
  );
}

/** Krzywa bramka z dwóch plecaków. */
function BackpackGoal({ left }: { left: string }) {
  return (
    <svg
      viewBox="0 0 40 14"
      className="absolute bottom-[26%] h-[30%] -translate-x-1/2"
      style={{ left }}
      aria-hidden
    >
      <g transform="rotate(-6 6 10)">
        <rect x="1" y="3" width="9" height="10" rx="2.5" fill="#2f7a4f" />
        <rect x="3" y="6" width="5" height="3" rx="1" fill="#25603f" />
      </g>
      <g transform="rotate(8 33 10)">
        <rect x="29" y="4" width="9" height="9.5" rx="2.5" fill="#b8862a" />
        <rect x="31" y="7" width="5" height="3" rx="1" fill="#97701f" />
      </g>
    </svg>
  );
}

// ─── 2. Boisko wiejskie (B-klasa) ──────────────────────────────────────────

const FOREST_BACK = pinesPath(88, 26, 40, 13, 11);
const FOREST_FRONT = pinesPath(92, 16, 28, 11, 71);
const FENCE_NET = netPath(74, 100, 4);
const FENCE_POSTS = range(X_FROM, X_TO, 24)
  .map((x) => `M${x} 72V100`)
  .join("");

function VillageBackdrop() {
  return (
    <Art>
      <path d={FOREST_BACK} fill="#1e2e26" />
      <path d={FOREST_FRONT} fill="#23362b" />
      {/* klubowy barak */}
      <rect x="150" y="76" width="44" height="18" fill="#353a36" />
      <path d="M146 77L172 64L198 77Z" fill="#40463f" />
      <rect x="158" y="82" width="7" height="12" fill="#262a27" />
      <rect x="172" y="81" width="14" height="6" fill={GOLD} opacity="0.35" />
      <path d={FENCE_NET} stroke="#8c958f" strokeWidth="0.3" opacity="0.35" />
      <path d={FENCE_POSTS} stroke="#59615b" strokeWidth="1.2" />
      <path d={`M${X_FROM} 73.5H${X_TO}`} stroke="#59615b" strokeWidth="1" />
    </Art>
  );
}

function VillageTurf() {
  return (
    <>
      <div className="absolute inset-x-0 top-[24%] h-px bg-white/20" />
      {[
        [18, 52, 16],
        [48, 64, 22],
        [76, 46, 12],
      ].map(([left, top, w]) => (
        <span
          key={left}
          className="absolute h-[18%] rounded-full bg-[#4a4430]/40"
          style={{ left: `${left}%`, top: `${top}%`, width: `${w}%` }}
        />
      ))}
      <SmallGoal left="62%" />
    </>
  );
}

/** Mała bramka z siatką. */
function SmallGoal({ left }: { left: string }) {
  return (
    <svg viewBox="0 0 30 22" className="absolute bottom-[24%] h-[58%] -translate-x-1/2" style={{ left }} aria-hidden>
      <path d="M4 21L8 15H28L24 21" fill="none" stroke={CHALK} strokeOpacity="0.25" strokeWidth="0.6" />
      <path d={range(6, 24, 3).map((x) => `M${x} 2V21`).join("") + range(5, 20, 3).map((y) => `M3 ${y}H25`).join("")} stroke={CHALK} strokeOpacity="0.22" strokeWidth="0.5" />
      <path d="M3 21V2H25V21" fill="none" stroke={CHALK} strokeWidth="1.8" strokeLinejoin="round" />
    </svg>
  );
}

// ─── 3. Orlik / Stadion lokalny ────────────────────────────────────────────

const ORLIK_TREES = pinesPath(90, 12, 20, 12, 131);
const ORLIK_CAGE = netPath(66, 100, 5);

function OrlikBackdrop() {
  const rows = range(64, 90, 5);
  return (
    <Art>
      <path d={ORLIK_TREES} fill="#1f2a2e" />
      {/* jedna zadaszona trybuna */}
      <path d="M44 56L206 50V56L44 62Z" fill="#454b57" />
      <path d="M52 61V94M125 58V94M198 55V94" stroke="#3a3f4a" strokeWidth="1.6" />
      {rows.map((y, i) => (
        <rect key={y} x={50 - i * 1.5} y={y} width={150 + i * 3} height="4.2" fill={i % 2 ? "#2f3441" : "#363c4a"} />
      ))}
      {crowd(52, 196, [65.2, 70.2, 80.2], 301, [CHALK, GREEN, GOLD])}
      <Floodlight x={20} top={38} panel={12} />
      <Floodlight x={230} top={38} panel={12} />
      <path d={ORLIK_CAGE} stroke="#9aa39d" strokeWidth="0.3" opacity="0.18" />
    </Art>
  );
}

function OrlikTurf() {
  return (
    <>
      <div
        className="absolute inset-0"
        style={{
          background:
            "repeating-linear-gradient(90deg, rgb(255 255 255 / 0.035) 0 14px, transparent 14px 28px)",
        }}
      />
      <div className="absolute inset-x-0 top-[22%] h-px bg-white/45" />
      <div className="absolute top-[22%] bottom-0 left-1/2 w-px bg-white/30" />
    </>
  );
}

// ─── 4. Stadion Ekstraklasy ────────────────────────────────────────────────

const FLAG_COLORS = [GREEN, CHALK, GOLD, RED];

function EkstraklasaBackdrop() {
  const tierRows = range(54, 90, 4.5);
  return (
    <Art>
      {/* dach i konstrukcja */}
      <rect x={X_FROM} y="44" width={X_TO - X_FROM} height="5" fill="#3b414e" />
      <path d={range(X_FROM, X_TO, 30).map((x) => `M${x} 49V96`).join("")} stroke="#2a2f3a" strokeWidth="2" />
      {tierRows.map((y, i) => (
        <rect key={y} x={X_FROM} y={y} width={X_TO - X_FROM} height="4" fill={i % 2 ? "#2b303c" : "#323846"} />
      ))}
      {crowd(X_FROM, X_TO, [54.8, 59.3, 63.8, 68.3, 72.8, 77.3, 81.8], 401, [CHALK, GREEN, GOLD, CHALK])}
      <rect x={X_FROM} y="90" width={X_TO - X_FROM} height="10" fill="#262a33" />
      {/* reklamy przy murawie */}
      {range(X_FROM + 8, X_TO, 40).map((x, i) => (
        <rect key={x} x={x} y="93" width="30" height="4" rx="0.5" fill={i % 3 === 0 ? GREEN : "#3b414e"} opacity={i % 3 === 0 ? 0.6 : 1} />
      ))}
      {/* flagi na dachu */}
      {range(10, 240, 23).map((x, i) => (
        <g key={x}>
          <path d={`M${x} 44V33`} stroke="#59606d" strokeWidth="0.6" />
          <path d={`M${x} 33L${x + 7} 35L${x} 37.5Z`} fill={FLAG_COLORS[i % FLAG_COLORS.length]} opacity="0.85" />
        </g>
      ))}
      <Floodlight x={-6} top={14} />
      <Floodlight x={256} top={14} />
    </Art>
  );
}

const MOWN_STRIPES =
  "repeating-linear-gradient(90deg, rgb(255 255 255 / 0.045) 0 22px, transparent 22px 44px)";

function EkstraklasaTurf() {
  return (
    <>
      <div className="absolute inset-0" style={{ background: MOWN_STRIPES }} />
      <div className="absolute inset-x-0 top-[22%] h-px bg-white/55" />
    </>
  );
}

// ─── 5. Europejska Arena (nocny mecz) ──────────────────────────────────────

const STARS = range(0, 26, 1).map((i) => ({
  x: r1(X_FROM + noise(i + 900) * (X_TO - X_FROM)),
  y: r1(8 + noise(i + 950) * 30),
  r: noise(i + 990) > 0.7 ? 0.8 : 0.5,
}));

const SKYLINE = range(X_FROM, X_TO, 14)
  .map((x, i) => {
    const h = r1(10 + noise(i + 600) * 22);
    return `M${x} 100V${100 - h}H${x + 12}V100Z`;
  })
  .join("");

/** Dwupoziomowa bryła areny: łuk dachu nad trybunami. */
const ARENA_SHELL = "M-36 100V60Q125 22 286 60V100Z";
const ARENA_UPPER = "M-26 66Q125 32 276 66V74Q125 42-26 74Z";
const ARENA_LOWER = "M-26 80Q125 54 276 80V90Q125 66-26 90Z";

function ArenaBackdrop() {
  return (
    <Art>
      {STARS.map((s, i) => (
        <circle key={i} cx={s.x} cy={s.y} r={s.r} fill={CHALK} opacity="0.45" />
      ))}
      <path d={SKYLINE} fill="#161a23" />
      {/* snopy reflektorów */}
      {[18, 84, 166, 232].map((x) => (
        <path key={x} d={`M${x - 3} 44L${x - 34} 100H${x + 34}L${x + 3} 44Z`} fill={CHALK} opacity="0.05" />
      ))}
      <path d={ARENA_SHELL} fill="#1c212c" />
      <path d={ARENA_UPPER} fill="#272d3a" />
      <path d={ARENA_LOWER} fill="#2b3240" />
      <path d="M-36 60Q125 22 286 60" fill="none" stroke="#3a4254" strokeWidth="3" />
      <path d="M-26 77Q125 49 276 77" fill="none" stroke={CHALK} strokeOpacity="0.22" strokeWidth="0.8" />
      {/* lampy na krawędzi dachu */}
      {[-10, 30, 75, 125, 175, 220, 260].map((x) => (
        <rect key={x} x={x - 2.5} y={r1(60 - 19 * (1 - ((x - 125) / 161) ** 2)) - 1.5} width="5" height="1.8" fill={CHALK} />
      ))}
    </Art>
  );
}

function ArenaTurf() {
  return (
    <>
      <div className="absolute inset-0" style={{ background: MOWN_STRIPES }} />
      <div className="absolute inset-x-[8%] top-[6%] h-[70%] rounded-[50%] bg-white/[0.04]" />
      <div className="absolute inset-x-0 top-[22%] h-px bg-white/60" />
    </>
  );
}

// ─── 6. Stadion Finałowy ───────────────────────────────────────────────────

const FINAL_FLASHES = range(0, 22, 1).map((i) => ({
  x: r1(-20 + noise(i + 1300) * 290),
  y: r1(64 + noise(i + 1350) * 22),
  delay: r1(noise(i + 1400) * 3.2),
}));

const CONFETTI = range(0, 18, 1).map((i) => ({
  x: r1(X_FROM + 120 + noise(i + 1500) * (X_TO - X_FROM - 240)),
  y: r1(10 + noise(i + 1550) * 34),
  rot: Math.round(noise(i + 1600) * 180),
  color: [GOLD, CHALK, GREEN][i % 3],
}));

function FinalBackdrop() {
  return (
    <Art>
      {CONFETTI.map((c, i) => (
        <rect
          key={i}
          x={c.x}
          y={c.y}
          width="2.4"
          height="1.2"
          fill={c.color}
          opacity="0.6"
          transform={`rotate(${c.rot} ${c.x + 1.2} ${c.y + 0.6})`}
        />
      ))}
      <path d={SKYLINE} fill="#18141d" />
      <path d={ARENA_SHELL} fill="#1f1b24" />
      {/* złote łuki elewacji */}
      <path
        d={range(-30, 270, 20)
          .map((x) => `M${x} 100V92Q${x + 10} 84 ${x + 20} 92`)
          .join("")}
        fill="none"
        stroke={GOLD}
        strokeOpacity="0.35"
        strokeWidth="0.8"
      />
      <path d={ARENA_UPPER} fill="#2b2833" />
      <path d={ARENA_LOWER} fill="#302c38" />
      {crowd(-20, 270, [68, 72], 1700, [GOLD, CHALK])}
      <path d="M-36 60Q125 22 286 60" fill="none" stroke={GOLD} strokeWidth="2.4" />
      <path d="M-26 77Q125 49 276 77" fill="none" stroke={GOLD} strokeOpacity="0.4" strokeWidth="0.8" />
      {/* flesze aparatów — widoczne tylko w animacji (bez reduced-motion) */}
      {FINAL_FLASHES.map((f, i) => (
        <circle
          key={i}
          className="nisza-flash"
          cx={f.x}
          cy={f.y}
          r="1.3"
          fill={CHALK}
          style={{ animationDelay: `${f.delay}s` }}
        />
      ))}
    </Art>
  );
}

function FinalTurf() {
  return (
    <>
      <div className="absolute inset-0" style={{ background: MOWN_STRIPES }} />
      <div className="absolute inset-x-0 top-[22%] h-px" style={{ background: GOLD, opacity: 0.7 }} />
      {CONFETTI.slice(0, 8).map((c, i) => (
        <span
          key={i}
          className="absolute h-[3px] w-1.5"
          style={{
            left: `${8 + i * 12}%`,
            top: `${40 + (i % 3) * 16}%`,
            background: c.color,
            opacity: 0.5,
            transform: `rotate(${c.rot}deg)`,
          }}
        />
      ))}
    </>
  );
}

/** Meta: puchar na końcu trasy (500 pkt). */
export function FinishProp() {
  return (
    <svg viewBox="0 0 28 40" className="h-full w-full" aria-hidden>
      <path d="M2 40V4" stroke={GOLD} strokeWidth="1.2" />
      <path d="M2 4H10V10H2Z" fill={GOLD} opacity="0.9" />
      <path d="M10 4H18V10H10Z" fill={CHALK} opacity="0.85" />
      {/* puchar */}
      <path d="M12 16H24V20Q24 27 18 28Q12 27 12 20Z" fill={GOLD} />
      <path d="M12 18Q8 18 9 21.5Q10 24 13 24M24 18Q28 18 27 21.5Q26 24 23 24" fill="none" stroke={GOLD} strokeWidth="1.2" />
      <rect x="17" y="28" width="2" height="4" fill={GOLD} />
      <rect x="14" y="32" width="8" height="3" rx="0.6" fill="#b8862a" />
      <rect x="15" y="17.5" width="2" height="6" rx="1" fill={CHALK} opacity="0.5" />
    </svg>
  );
}

/** Rejestr 6 scenerii w kolejności z lib/nisza/scenery.ts. */
export const SCENERY_ART: readonly SceneryArt[] = [
  { sky: "#1f2a27", turf: "#284631", Backdrop: MeadowBackdrop, Turf: MeadowTurf },
  { sky: "#1c2726", turf: "#2a4330", Backdrop: VillageBackdrop, Turf: VillageTurf },
  { sky: "#1b222a", turf: "#285639", Backdrop: OrlikBackdrop, Turf: OrlikTurf },
  { sky: "#181e29", turf: "#2a5d3f", Backdrop: EkstraklasaBackdrop, Turf: EkstraklasaTurf },
  { sky: "#10131b", turf: "#225036", Backdrop: ArenaBackdrop, Turf: ArenaTurf },
  { sky: "#15111a", turf: "#27583c", Backdrop: FinalBackdrop, Turf: FinalTurf },
];
