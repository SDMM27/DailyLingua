/** Finds YouTube videos in the studied language with the YouTube Data API (YOUTUBE_API_KEY). */
import { z } from "zod";
import type { Language } from "@/lib/schemas/common";

export interface VideoCandidate {
  id: string;
  title: string;
  channel: string;
  description: string;
  minutes: number;
}

const API = "https://www.googleapis.com/youtube/v3";
const MINUTES = { min: 2, max: 30 };

const searchSchema = z.object({ items: z.array(z.object({ id: z.object({ videoId: z.string() }) })) });
const videosSchema = z.object({
  items: z.array(
    z.object({
      id: z.string(),
      snippet: z.object({
        title: z.string(),
        channelTitle: z.string(),
        description: z.string(),
        defaultAudioLanguage: z.string().optional(),
      }),
      contentDetails: z.object({
        duration: z.string(),
        regionRestriction: z.object({ allowed: z.array(z.string()).optional(), blocked: z.array(z.string()).optional() }).optional(),
      }),
      status: z.object({ embeddable: z.boolean() }),
    }),
  ),
});

/** Minutes of an ISO 8601 duration (« PT1H2M3S »); 0 when it is not one (a live stream). */
export function durationMinutes(duration: string): number {
  const match = /^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/.exec(duration);
  if (!match) return 0;
  const [, hours, minutes, seconds] = match.map((part) => Number(part ?? 0));
  return hours * 60 + minutes + seconds / 60;
}

/** Videos the app can show: embeddable, visible from France, of a reasonable length and not known to be in another language. */
export function usableVideos(language: Language, response: unknown): VideoCandidate[] {
  return videosSchema.parse(response).items.flatMap(({ id, snippet, contentDetails, status }) => {
    const minutes = durationMinutes(contentDetails.duration);
    const region = contentDetails.regionRestriction;
    const hidden = region?.blocked?.includes("FR") || (region?.allowed && !region.allowed.includes("FR"));
    const spoken = snippet.defaultAudioLanguage?.toLowerCase().split("-")[0];
    if (!status.embeddable || hidden || minutes < MINUTES.min || minutes > MINUTES.max) return [];
    if (spoken && spoken !== "zxx" && spoken !== language) return [];
    return [
      { id, title: snippet.title, channel: snippet.channelTitle, description: snippet.description.slice(0, 300), minutes: Math.round(minutes) },
    ];
  });
}

export async function searchVideos(language: Language, query: string, apiKey: string): Promise<VideoCandidate[]> {
  async function call(path: string, params: Record<string, string>): Promise<unknown> {
    const response = await fetch(`${API}/${path}?${new URLSearchParams(params)}`, {
      // In a header, so that the key never shows in an address.
      headers: { "X-Goog-Api-Key": apiKey },
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) throw new Error(`youtube ${path}: HTTP ${response.status}`);
    return response.json();
  }
  const found = searchSchema.parse(
    await call("search", {
      part: "id",
      type: "video",
      q: query,
      relevanceLanguage: language,
      videoEmbeddable: "true",
      safeSearch: "strict",
      maxResults: "12",
    }),
  );
  if (found.items.length === 0) return [];
  const ids = found.items.map((item) => item.id.videoId).join(",");
  return usableVideos(language, await call("videos", { part: "snippet,contentDetails,status", id: ids }));
}

const oembedSchema = z.object({ title: z.string(), author_name: z.string() });

/** Title and channel of a video, read when the lesson is shown; null when the video is no longer available. */
export async function videoDetails(id: string): Promise<{ title: string; channel: string } | null> {
  const watch = encodeURIComponent(`https://www.youtube.com/watch?v=${id}`);
  try {
    const response = await fetch(`https://www.youtube.com/oembed?format=json&url=${watch}`, {
      signal: AbortSignal.timeout(3000),
      next: { revalidate: 86_400 },
    });
    if (!response.ok) return null;
    const { title, author_name } = oembedSchema.parse(await response.json());
    return { title, channel: author_name };
  } catch {
    return null;
  }
}
