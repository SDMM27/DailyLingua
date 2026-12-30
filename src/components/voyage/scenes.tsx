import type { ReactNode } from "react";

/**
 * The illustrations of « Le voyage »: a café, a market, the façades of the path's street and the sun of a
 * finished lesson. Colours come from the CSS variables of a `.voyage` ancestor (globals.css), so a scene
 * takes the colour of its language and follows dark mode. Decorative: always hidden from screen readers.
 */
const c = (name: string) => `var(--${name})`;

function Art({ box, children, className = "" }: { box: string; children: ReactNode; className?: string }) {
  return (
    <svg viewBox={box} preserveAspectRatio="xMidYMax slice" aria-hidden="true" className={`block h-auto w-full ${className}`}>
      {children}
    </svg>
  );
}

function Cup({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <ellipse cx="16" cy="22" rx="21" ry="4.5" fill={c("metal")} />
      <ellipse cx="16" cy="21" rx="11" ry="2" fill={c("wood2")} opacity=".25" />
      <path d="M3 2h26c0 12-4 20-13 20S3 14 3 2z" fill={c("card")} />
      <path d="M29 6c9-1 9 11-2 11" fill="none" stroke={c("card")} strokeWidth="3.5" />
      <ellipse cx="16" cy="3" rx="13" ry="3.5" fill={c("wood")} />
      <path d="M12-6c-5-6 4-8 0-14M21-7c-4-5 3-7 0-12" fill="none" stroke={c("trim")} strokeWidth="2" strokeLinecap="round" opacity=".8" />
    </g>
  );
}

function Pastry({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <path d="M0 18C6 0 38-4 52 8c6 6 8 14 6 16-6-6-10-8-14-6-8-6-20-6-28 2-6-2-12 0-16-2z" fill="#d98e35" />
      <path d="M14 6c4 5 4 10 2 14M30 3c3 5 3 11 1 15M43 7c1 4 0 8-2 11" fill="none" stroke="#a9621f" strokeWidth="2.5" strokeLinecap="round" />
    </g>
  );
}

function Barista({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path d="M-48 118c0-46 18-62 48-62s48 16 48 62z" fill={c("card")} />
      <path d="M-27 118l4-48c14 10 32 10 46 0l4 48z" fill={c("leaf")} />
      <rect x="-10" y="38" width="20" height="24" rx="8" fill={c("skin")} />
      <circle cx="20" cy="-22" r="17" fill={c("hair")} />
      <ellipse cx="0" cy="16" rx="29" ry="32" fill={c("skin")} />
      <path d="M-31 14c-4-28 12-44 34-42 20 2 32 16 28 40-6-4-9-12-10-20-12 10-32 14-46 10-2 4-4 9-6 12z" fill={c("hair")} />
      <circle cx="-10" cy="18" r="2.6" fill={c("wood2")} />
      <circle cx="12" cy="18" r="2.6" fill={c("wood2")} />
      <path d="M-9 31c5 6 14 6 19 0" fill="none" stroke={c("wood2")} strokeWidth="2.4" strokeLinecap="round" />
      <circle cx="-17" cy="27" r="4" fill={c("wall")} opacity=".45" />
      <circle cx="19" cy="27" r="4" fill={c("wall")} opacity=".45" />
    </g>
  );
}

const BOTTLES = ["leaf", "glass", "wood2", "trim", "leaf"];

/** The café: window, morning light, coffee machine and counter. `height`: how much of the wall shows above it. */
export function CafeScene({ height = 260, className }: { height?: number; className?: string }) {
  return (
    <Art box={`0 ${300 - height} 390 ${height}`} className={className}>
      <rect x="0" y="-20" width="390" height="340" fill={c("wall")} />
      <path d="M24 170V96c0-70 120-70 120 0v74z" fill={c("trim")} />
      <path d="M32 170V97c0-60 104-60 104 0v73z" fill={c("sky")} />
      <circle cx="108" cy="92" r="18" fill={c("sun")} />
      <path d="M32 170v-30l18-8v-14h22v20l16-6v-26c0-8 20-8 20 0v30l28 6v28z" fill={c("wall2")} opacity=".55" />
      <path d="M84 40v130M32 112h104" fill="none" stroke={c("trim")} strokeWidth="4" />
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <path key={i} d={`M${18 + i * 22} 26h22l3 30c-2 10-23 10-25 0z`} fill={c(i % 2 ? "trim" : "wall2")} />
      ))}
      <rect x="236" y="76" width="140" height="6" rx="3" fill={c("wood")} />
      {BOTTLES.map((color, i) => (
        <g key={i}>
          <rect x={248 + i * 25} y={46 - (i % 2) * 8} width="15" height={30 + (i % 2) * 8} rx="5" fill={c(color)} />
          <rect x={252 + i * 25} y={36 - (i % 2) * 8} width="7" height="12" rx="2" fill={c("wood2")} />
        </g>
      ))}
      <rect x="236" y="130" width="140" height="6" rx="3" fill={c("wood")} />
      {[250, 278, 306, 334].map((x) => (
        <path key={x} d={`M${x} 112h20c0 12-3 18-10 18s-10-6-10-18z`} fill={c("card")} />
      ))}
      <path d="M32 170L190 300H40L-30 190z" fill={c("sun")} opacity=".22" />
      <Barista x={196} y={height < 200 ? 164 : 112} s={height < 200 ? 0.72 : 1} />
      <rect x="268" y="144" width="108" height="80" rx="16" fill={c("metal")} />
      <rect x="268" y="144" width="108" height="20" rx="10" fill={c("card")} />
      <rect x="352" y="154" width="24" height="70" rx="8" fill={c("metal2")} opacity=".6" />
      <circle cx="322" cy="184" r="12" fill={c("card")} />
      <path d="M322 184l6-6" fill="none" stroke={c("wall2")} strokeWidth="2.5" />
      <rect x="282" y="196" width="22" height="10" rx="3" fill={c("wood2")} />
      <rect x="336" y="196" width="22" height="10" rx="3" fill={c("wood2")} />
      <path d="M293 206v6M347 206v6" fill="none" stroke={c("metal2")} strokeWidth="5" />
      <rect x="-10" y="222" width="410" height="16" rx="6" fill={c("trim")} />
      <rect x="-10" y="236" width="410" height="70" fill={c("wood")} />
      <rect x="-10" y="236" width="410" height="8" fill={c("wood2")} />
      {[16, 112, 208, 304].map((x) => (
        <rect key={x} x={x} y="256" width="74" height="60" rx="10" fill={c("wood2")} opacity=".55" />
      ))}
      <Cup x={40} y={200} s={1.05} />
      <ellipse cx="128" cy="221" rx="44" ry="6" fill={c("card")} />
      <Pastry x={98} y={196} />
      <Cup x={284} y={204} s={0.8} />
      <Cup x={336} y={204} s={0.8} />
    </Art>
  );
}

function Awning({ x, color }: { x: number; color: string }) {
  return (
    <>
      {[0, 1, 2, 3].map((i) => (
        <path key={i} d={`M${x + i * 30} 62h30v24c-4 10-26 10-30 0z`} fill={c(i % 2 ? "trim" : color)} />
      ))}
      <path d={`M${x + 8} 62v100M${x + 112} 62v100`} fill="none" stroke={c("wood2")} strokeWidth="5" />
    </>
  );
}

function Crate({ x, color }: { x: number; color: string }) {
  return (
    <>
      <rect x={x} y="138" width="54" height="28" rx="4" fill={c("wood")} />
      {[0, 1, 2].map((i) => (
        <circle key={i} cx={x + 10 + i * 17} cy="136" r="10" fill={color} />
      ))}
      <rect x={x + 4} y="148" width="46" height="5" rx="2" fill={c("wood2")} />
    </>
  );
}

/** The market square. */
export function MarketScene({ className }: { className?: string }) {
  return (
    <Art box="0 0 390 180" className={className}>
      <rect width="390" height="180" fill={c("sky")} />
      <circle cx="324" cy="40" r="22" fill={c("sun")} />
      <path d="M0 180V70h54V40h62v50h70V56h56v40h60V74h88v106z" fill={c("wall")} opacity=".55" />
      <Awning x={26} color="wall2" />
      <Awning x={232} color="leaf" />
      <Crate x={30} color="#d9542f" />
      <Crate x={92} color={c("leaf")} />
      <Crate x={234} color="#e8a730" />
      <Crate x={296} color="#8b3b62" />
      <rect y="165" width="390" height="15" fill={c("wood2")} />
    </Art>
  );
}

const WALLS = ["wall", "trim", "wall2", "leaf", "wall", "glass", "trim", "wall2", "wall", "leaf", "wall2"];

function Roof({ kind, wall }: { kind: number; wall: string }) {
  if (kind === 0) return <path d="M14 46L156 8l142 38z" fill={c("wood")} />;
  if (kind === 1) return <rect x="10" y="28" width="292" height="18" rx="4" fill={c("wood")} />;
  if (kind === 2) return <path d="M14 46c0-48 284-48 284 0z" fill={c("wall2")} />;
  return <path d="M14 46V30h46V16h60v14h72V8h54v22h52v16z" fill={wall} />;
}

function Window({ x, glow }: { x: number; glow: string }) {
  return (
    <>
      <path d={`M${x} 116V82c0-20 40-20 40 0v34z`} fill={c("trim")} />
      <path d={`M${x + 5} 112V84c0-14 30-14 30 0v28z`} fill={glow} />
      <path d={`M${x + 20} 74v38M${x + 5} 96h30`} fill="none" stroke={c("trim")} strokeWidth="2.5" />
      <rect x={x - 3} y="115" width="46" height="6" rx="2" fill={c("wood")} />
    </>
  );
}

export type FacadeState = "done" | "now" | "open" | "later";

/** The building of a unit in the street: its windows are lit unless the unit is still ahead (`later`). */
export function Facade({ number, state, className }: { number: number; state: FacadeState; className?: string }) {
  const lit = state !== "later";
  const wall = c(lit ? WALLS[(number - 1) % WALLS.length] : "metal2");
  const glow = c(lit ? "light" : "wood2");
  return (
    <Art box="0 0 390 196" className={className}>
      <rect y="176" width="390" height="20" fill={c("metal2")} opacity=".45" />
      <path d="M318 0h72v196h-72z" fill={c("metal")} opacity=".5" />
      {[0, 1, 2, 3, 4, 5, 6].map((i) => (
        <path key={i} d={`M318 ${i * 30 + 14}h72`} fill="none" stroke={c("metal2")} strokeWidth="5" opacity=".5" />
      ))}
      <Roof kind={number % 4} wall={wall} />
      <rect x="22" y="44" width="268" height="134" fill={wall} />
      <rect x="268" y="44" width="22" height="134" fill="#000" opacity=".13" />
      <rect x="14" y="44" width="284" height="9" rx="2" fill={c("trim")} />
      <Window x={44} glow={glow} />
      <Window x={230} glow={glow} />
      <path d="M126 178V98c0-34 60-34 60 0v80z" fill={c("wood2")} />
      {lit ? (
        <path d="M132 178V100c0-26 48-26 48 0v78z" fill={c("light")} opacity=".95" />
      ) : (
        <path d="M156 80v98" fill="none" stroke={c("metal")} strokeWidth="2" />
      )}
      {state === "now" && (
        <>
          <path d="M132 178h48l40 18H92z" fill={c("light")} opacity=".55" />
          <Barista x={156} y={136} s={0.36} />
        </>
      )}
      {[0, 1, 2, 3, 4].map((i) => (
        <path key={i} d={`M${106 + i * 20} 86h20v14c-3 8-17 8-20 0z`} fill={c(i % 2 ? "card" : lit ? "wall2" : "metal")} />
      ))}
      {number === 2 ? <Cup x={142} y={60} s={0.9} /> : <circle cx="156" cy="66" r="8" fill={glow} />}
      {lit && (
        <>
          <path d="M306 178c-4-20 26-20 22 0z" fill={c("wood")} />
          <circle cx="317" cy="150" r="14" fill={c("leaf")} />
          <circle cx="308" cy="160" r="10" fill={c("leaf")} />
        </>
      )}
      {state === "now" && (
        <g transform="translate(352 92)">
          <path d="M0 34C-14 18-18 10-18 0a18 18 0 0136 0c0 10-4 18-18 34z" fill={c("wall2")} />
          <circle r="7" fill={c("card")} />
        </g>
      )}
      {state === "done" && (
        <g transform="translate(352 110)">
          <circle r="15" fill={c("leaf")} />
          <path d="M-7 0l5 5 9-10" fill="none" stroke="#fff" strokeWidth="3.5" strokeLinecap="round" />
        </g>
      )}
    </Art>
  );
}

/** The sun behind a cup: the picture of a finished lesson. */
export function SunScene({ className }: { className?: string }) {
  return (
    <Art box="0 0 390 230" className={className}>
      <g className="voyage-sunburst">
        {Array.from({ length: 24 }, (_, i) => (
          <path key={i} d="M195 150L186 -30h18z" fill={c("sun")} opacity={i % 2 ? 0.16 : 0.3} transform={`rotate(${i * 15} 195 150)`} />
        ))}
      </g>
      <circle cx="195" cy="150" r="78" fill={c("sun")} />
      <ellipse cx="195" cy="198" rx="78" ry="14" fill={c("metal")} />
      <ellipse cx="195" cy="194" rx="78" ry="14" fill={c("card")} />
      <Cup x={150} y={118} s={3} />
      <Pastry x={232} y={176} />
    </Art>
  );
}

/** The scene of a unit, by the place its id names; any other unit shows its own building. */
export function UnitScene({ unitId, number, className }: { unitId: string; number: number; className?: string }) {
  if (unitId.endsWith("-cafe")) return <CafeScene height={232} className={className} />;
  if (unitId.endsWith("-courses") || unitId.endsWith("-nombres-prix")) return <MarketScene className={className} />;
  return (
    <div className={`bg-[var(--sky)] pt-6 ${className ?? ""}`}>
      <Facade number={number} state="now" />
    </div>
  );
}
