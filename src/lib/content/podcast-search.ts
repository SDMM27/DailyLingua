/** Finds podcast episodes on a subject in Apple's public directory (iTunes Search API: free, no key). */
import { z } from "zod";
import { languageInfo } from "@/lib/domain/languages";
import type { Language } from "@/lib/schemas/common";
import type { LessonPodcast } from "@/lib/schemas/custom-lesson";

export interface PodcastCandidate extends LessonPodcast {
  description: string;
}

const API = "https://itunes.apple.com/search";
const MINUTES = { min: 3, max: 45 };
const MAX_CANDIDATES = 16;

const searchSchema = z.object({ results: z.array(z.unknown()) });
const episodeSchema = z.object({
  trackName: z.string().min(1),
  collectionName: z.string().min(1),
  trackViewUrl: z.url({ protocol: /^https$/ }),
  episodeUrl: z.url({ protocol: /^https$/ }),
  trackTimeMillis: z.number(),
  description: z.string().optional(),
  episodeContentType: z.string().optional(),
  contentAdvisoryRating: z.string().optional(),
});

/** Episodes the app can play: a secure audio file, a reasonable length, not explicit. One per title. */
export function usableEpisodes(response: unknown): PodcastCandidate[] {
  const episodes = searchSchema.parse(response).results.flatMap((result): PodcastCandidate[] => {
    const parsed = episodeSchema.safeParse(result);
    if (!parsed.success) return [];
    const e = parsed.data;
    const minutes = Math.round(e.trackTimeMillis / 60_000);
    if (minutes < MINUTES.min || minutes > MINUTES.max) return [];
    if (e.contentAdvisoryRating === "Explicit" || (e.episodeContentType && e.episodeContentType !== "audio")) return [];
    return [
      {
        title: e.trackName,
        show: e.collectionName,
        audioUrl: e.episodeUrl,
        pageUrl: e.trackViewUrl,
        minutes,
        description: (e.description ?? "").slice(0, 400),
      },
    ];
  });
  return [...new Map(episodes.map((e) => [`${e.show}\n${e.title}`, e])).values()];
}

/** The directory is split by country: the one of the language's reference voice. */
function storefront(language: Language): string {
  return languageInfo(language).voice.split("-")[1];
}

export async function searchPodcasts(language: Language, queries: readonly string[]): Promise<PodcastCandidate[]> {
  const found = await Promise.all(
    queries.map(async (term) => {
      const params = new URLSearchParams({ term, media: "podcast", entity: "podcastEpisode", country: storefront(language), limit: "20" });
      const response = await fetch(`${API}?${params}`, { signal: AbortSignal.timeout(10_000) });
      if (!response.ok) throw new Error(`podcast search: HTTP ${response.status}`);
      return usableEpisodes(await response.json());
    }),
  );
  // The best results of each search first.
  const longest = Math.max(0, ...found.map((list) => list.length));
  const mixed = Array.from({ length: longest }, (_, i) => found.flatMap((list) => list[i] ?? [])).flat();
  return [...new Map(mixed.map((e) => [e.audioUrl, e])).values()].slice(0, MAX_CANDIDATES);
}
