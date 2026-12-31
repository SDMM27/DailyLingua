import { CafeScene } from "@/components/voyage/scenes";
import { Figure, type Mood } from "@/components/voyage/figure";
import { Building, Lamp } from "@/components/voyage/street-scene";
import type { Cast, Episode } from "@/lib/episodes";

const SPACING = 190;

/** The scene of an episode: Leo and who he talks to. On a street, the camera follows him from sign to sign. Decorative. */
export function Stage({
  episode,
  position,
  mood,
  cast = [episode.partner.who],
}: {
  episode: Episode;
  /** 0 at the first beat, 1 at the end. */
  position: number;
  mood: Mood;
  cast?: Cast[];
}) {
  const { place } = episode;
  if (place.kind === "cafe") {
    return (
      <div aria-hidden="true" className="absolute inset-0 overflow-hidden">
        <CafeScene height={300} className="!h-full" />
        <svg viewBox="0 0 390 300" preserveAspectRatio="xMinYMax slice" className="absolute inset-0 size-full">
          {/* In the foreground, on this side of the counter: cut at the waist, whole on the left at any height. */}
          <g transform="translate(60 372) scale(1.25)">
            <g className="episode-hero">
              <Figure who="leo" mood={mood} />
            </g>
          </g>
        </svg>
      </div>
    );
  }
  const travel = position * (place.signs.length - 2) * SPACING;
  return (
    <svg viewBox="0 0 390 300" preserveAspectRatio="xMidYMax slice" aria-hidden="true" className="absolute inset-0 size-full">
      <rect x="-300" y="-600" width="990" height="900" fill="var(--sky)" />
      <circle cx="322" cy="40" r="24" fill="var(--sun)" />
      <g className="episode-camera" style={{ transform: `translateX(${-travel}px)` }}>
        {place.signs.map((sign, i) => (
          <g key={sign} transform={`translate(${10 + i * SPACING} 258)`}>
            <Building index={i} sign={sign} state="now" />
          </g>
        ))}
        <rect x="-600" y="258" width="3000" height="90" fill="var(--ground)" />
        {place.signs.map((sign, i) => (
          <g key={sign} transform={`translate(${i * SPACING} 272)`}>
            <Lamp />
          </g>
        ))}
      </g>
      <g className="episode-hero" data-walking={mood === "happy" || undefined} key={position} transform="translate(120 288)">
        <Figure who="leo" mood={mood} />
      </g>
      {cast.map((who, i) => (
        <g key={who} transform={`translate(${254 + i * 74} 288) scale(-1 1)`}>
          <Figure who={who} mood={mood === "happy" ? "happy" : "calm"} />
        </g>
      ))}
    </svg>
  );
}
