import type { ReactNode } from "react";

/**
 * The street of the path: one building with its sign per day (or unit), and Leo who walks along it. Same rule as
 * scenes.tsx: colours follow the `.voyage` ancestor and dark mode; decorative, hidden from screen readers.
 */
const WALLS = [
  ["#d9783f", "#a9502a"],
  ["#7f93b5", "#54688c"],
  ["#e9c88a", "#b98f4e"],
  ["#5f9a8c", "#3d6f64"],
  ["#c2604e", "#8f3f33"],
  ["#e0a13f", "#b27724"],
  ["#96749e", "#6a4d74"],
] as const;

export interface Place {
  /** Changes the colours and the roof, so that neighbours differ. */
  index: number;
  sign: string;
  state: "done" | "now" | "later";
}

/** Origin at the bottom left, 170 wide and about 230 high. */
function Building({ index, sign, state }: Place) {
  const ahead = state === "later";
  const [wall, trim] = ahead ? ["#a9a196", "#8a8277"] : WALLS[index % WALLS.length];
  const glow = ahead ? "#6b6258" : "var(--light)";
  return (
    <>
      <rect y="-190" width="170" height="190" fill={wall} />
      <rect x="-5" y="-200" width="180" height="12" rx="4" fill={trim} />
      {index % 2 ? <path d="M0-198Q85-262 170-198z" fill={trim} /> : <path d="M-6-198L85-238l91 40z" fill={ahead ? trim : "#8c3f2c"} />}
      {[18, 73, 128].map((x) => (
        <g key={x}>
          <path d={`M${x}-140v-24c0-16 24-16 24 0v24z`} fill={trim} />
          <path d={`M${x + 4}-142v-22c0-11 16-11 16 0v22z`} fill={glow} />
        </g>
      ))}
      <rect x="10" y="-128" width="150" height="30" rx="8" fill="#2b1d2e" />
      <text x="85" y="-108" textAnchor="middle" fontWeight="800" fontSize="15" letterSpacing="1.5" fill="#fff8e8">
        {sign}
      </text>
      {[0, 1, 2, 3, 4, 5].map((k) => (
        <path key={k} d={`M${19 + k * 22}-92h22v12q-11 12-22 0z`} fill={k % 2 ? "#fbeed6" : trim} />
      ))}
      <path d="M55 0v-46c0-38 60-38 60 0V0z" fill="#3a2334" />
      <path d="M61 0v-44c0-30 48-30 48 0V0z" fill={glow} />
      {[10, 126].map((x) => (
        <g key={x}>
          <rect x={x} y="-62" width="34" height="42" rx="6" fill={glow} />
          <path d={`M${x + 17}-62v42`} fill="none" stroke={trim} strokeWidth="3" />
        </g>
      ))}
      {state === "done" && (
        <g transform="translate(152 -190)">
          <circle r="17" fill="#2f7d55" />
          <path d="M-7 0l5 6 10-12" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      )}
    </>
  );
}

const CURLS = [
  [-17, -128, 10],
  [-5, -137, 12],
  [10, -136, 12],
  [19, -126, 9],
] as const;

/** Leo, standing: origin between his feet, about 150 high. */
function Leo() {
  const ink = "#241620";
  const skin = "#eaa77d";
  const coat = "#e0512f";
  const line = { fill: "none", strokeLinecap: "round", strokeLinejoin: "round" } as const;
  return (
    <>
      <ellipse cy="1" rx="32" ry="6" fill="#000" opacity=".25" />
      {[-1, 1].map((side) => (
        <g key={side} className="leg">
          <path d={`M${side * 9}-38L${side * 11}-5`} stroke="#2d3760" strokeWidth="12" {...line} />
          <rect x={side < 0 ? -19 : 3} y="-8" width="18" height="9" rx="4" fill={ink} />
        </g>
      ))}
      <path d="M-24-34c-2-34 4-54 24-54s26 20 24 54q-24 8-48 0z" fill={coat} />
      <path d="M-20-74Q-31-56-27-42M20-76Q40-84 40-110" stroke={coat} strokeWidth="11" {...line} />
      <circle cx="-27" cy="-39" r="6" fill={skin} />
      <circle cx="40" cy="-113" r="6.5" fill={skin} />
      <rect x="-7" y="-92" width="14" height="12" rx="5" fill={skin} />
      <circle cy="-111" r="24" fill={skin} />
      {CURLS.map(([x, y, r]) => (
        <circle key={x} cx={x} cy={y} r={r} fill="#2c1a22" />
      ))}
      <path d="M-13-111q5-6 10 0M5-111q5-6 10 0" stroke={ink} strokeWidth="2.6" {...line} />
      <path d="M-9-101q9 3 19 0-2 11-10 11t-9-11z" fill="#7a1f30" />
    </>
  );
}

function Lamp() {
  return (
    <>
      <path d="M0 0v-104" stroke="#2b2036" strokeWidth="5" />
      <circle cy="-110" r="30" fill="var(--sun)" opacity=".25" />
      <path d="M-9-118h18l-4 16h-10z" fill="#ffe2a0" />
    </>
  );
}

function At({ x, y, scale = 1, children }: { x: number; y: number; scale?: number; children: ReactNode }) {
  return <g transform={`translate(${x} ${y}) scale(${scale})`}>{children}</g>;
}

/** Where the learner stands, between the place just left and the next one. `walk`: Leo arrives on foot. */
export function StreetScene({ before, here, after, walk = false }: { before?: Place; here: Place; after?: Place; walk?: boolean }) {
  return (
    <svg viewBox="0 0 390 300" preserveAspectRatio="xMidYMax slice" aria-hidden="true" className="absolute inset-0 size-full">
      <rect x="-300" y="-600" width="990" height="900" fill="var(--sky)" />
      <circle cx="322" cy="40" r="24" fill="var(--sun)" />
      {before && (
        <At x={-118} y={262} scale={0.95}>
          <Building {...before} />
        </At>
      )}
      <At x={100} y={262} scale={1.12}>
        <Building {...here} />
      </At>
      {after && (
        <At x={308} y={262} scale={0.95}>
          <Building {...after} />
        </At>
      )}
      <rect x="-300" y="262" width="990" height="80" fill="var(--ground)" />
      <At x={368} y={276}>
        <Lamp />
      </At>
      <At x={92} y={286} scale={0.86}>
        <g className={walk ? "voyage-walk" : undefined}>
          <Leo />
        </g>
      </At>
    </svg>
  );
}

/** One building alone, beside its label on the road. */
export function PlaceArt({ className = "", ...place }: Place & { className?: string }) {
  return (
    <svg viewBox="-8 -245 186 250" aria-hidden="true" className={className}>
      <Building {...place} />
    </svg>
  );
}
