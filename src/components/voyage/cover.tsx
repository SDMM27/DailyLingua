import Image, { type StaticImageData } from "next/image";
import type { Topic } from "@/lib/schemas/preferences";
import alps from "./covers/alps.svg";
import city from "./covers/city.svg";
import market from "./covers/market.svg";
import pot from "./covers/pot.svg";
import ruin from "./covers/ruin.svg";
import sea from "./covers/sea.svg";

const COVERS: Record<Topic, StaticImageData> = {
  société: city,
  culture: market,
  histoire: ruin,
  sciences: alps,
  économie: market,
  politique: city,
  littérature: sea,
  cinéma: city,
  technologie: city,
  voyage: sea,
  gastronomie: pot,
  sport: alps,
};

/**
 * Our own picture for a content, by its first domain. The real thumbnail is never shown: it would be
 * requested from Google before the learner asked to watch. Fills its (relative) parent; decorative.
 */
export function Cover({ topics }: { topics: readonly Topic[] }) {
  return <Image src={topics[0] ? COVERS[topics[0]] : sea} alt="" fill unoptimized priority className="object-cover" />;
}
