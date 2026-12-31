import type { Cast } from "@/lib/episodes";

export type Mood = "calm" | "happy" | "lost";

const LOOKS: Record<Cast, { skin: string; hair: string; top: string; legs: string; cut: "curls" | "long" | "short" | "bun" }> = {
  leo: { skin: "#eaa77d", hair: "#2c1a22", top: "#e0512f", legs: "#2d3760", cut: "curls" },
  giulia: { skin: "#f2bb97", hair: "#7a2a3e", top: "#2f9c8c", legs: "#2b2338", cut: "long" },
  anna: { skin: "#f6cdb0", hair: "#d9a441", top: "#6d4b8e", legs: "#2b2338", cut: "short" },
  sara: { skin: "#d99a72", hair: "#1f1512", top: "#57704a", legs: "#2b2338", cut: "long" },
  signora: { skin: "#e8b495", hair: "#d9d6da", top: "#6d4b8e", legs: "#4a3a55", cut: "bun" },
};

const CURLS = [
  [-17, -128, 10],
  [-5, -137, 12],
  [10, -136, 12],
  [19, -126, 9],
] as const;

const INK = "#241620";
const LINE = { fill: "none", strokeLinecap: "round", strokeLinejoin: "round" } as const;

/** A character of the story, standing: origin between the feet, about 150 high. Decorative. */
export function Figure({ who, mood = "calm" }: { who: Cast; mood?: Mood }) {
  const { skin, hair, top, legs, cut } = LOOKS[who];
  return (
    <>
      <ellipse cy="1" rx="32" ry="6" fill="#000" opacity=".25" />
      {[-1, 1].map((side) => (
        <g key={side} className="leg">
          <path d={`M${side * 9}-38L${side * 11}-5`} stroke={legs} strokeWidth="12" {...LINE} />
          <rect x={side < 0 ? -19 : 3} y="-8" width="18" height="9" rx="4" fill={INK} />
        </g>
      ))}
      <g className="bust">
        {cut === "long" && <path d="M-27-118c-6 34-4 52 4 58h46c8-8 10-26 4-58z" fill={hair} />}
        {cut === "bun" && <circle cx="2" cy="-146" r="12" fill={hair} />}
        <path d="M-24-34c-2-34 4-54 24-54s26 20 24 54q-24 8-48 0z" fill={top} />
        <path d="M-20-74Q-31-56-27-42" stroke={top} strokeWidth="11" {...LINE} />
        <circle cx="-27" cy="-39" r="6" fill={skin} />
        <path d={mood === "happy" ? "M20-76Q40-84 40-110" : mood === "lost" ? "M20-76Q42-82 24-112" : "M20-74Q31-56 27-42"} stroke={top} strokeWidth="11" {...LINE} />
        <circle cx={mood === "happy" ? 40 : mood === "lost" ? 23 : 27} cy={mood === "happy" ? -113 : mood === "lost" ? -114 : -39} r="6.5" fill={skin} />
        <rect x="-7" y="-92" width="14" height="12" rx="5" fill={skin} />
        <circle cy="-111" r="24" fill={skin} />
        {cut === "curls" && CURLS.map(([x, y, r]) => <circle key={x} cx={x} cy={y} r={r} fill={hair} />)}
        {cut === "bun" && <path d="M-23-116c-2-30 48-30 46 0-12-6-14-14-22-12s-12 10-24 12z" fill={hair} />}
        {(cut === "long" || cut === "short") && <path d="M-24-108c-8-38 54-42 48 0-12-4-18-12-22-20-6 10-14 17-26 20z" fill={hair} />}
        {mood === "happy" ? (
          <>
            <path d="M-13-111q5-6 10 0M5-111q5-6 10 0" stroke={INK} strokeWidth="2.6" {...LINE} />
            <path d="M-9-101q9 3 19 0-2 11-10 11t-9-11z" fill="#7a1f30" />
          </>
        ) : (
          <>
            <circle cx="-8" cy="-111" r="2.8" fill={INK} />
            <circle cx="9" cy="-111" r="2.8" fill={INK} />
            <path d={mood === "lost" ? "M-14-121l10-3M4-121l10 2M-7-96q4-5 8-1t7-2" : "M-6-99q7 6 14 0"} stroke={INK} strokeWidth="2.4" {...LINE} />
          </>
        )}
      </g>
    </>
  );
}
