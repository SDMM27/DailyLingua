/**
 * Turns candidate songs (artist, title, style) into catalogue entries: finds the official YouTube
 * video with the YouTube Data API, keeps it only if the artist published it (channel named after them
 * and with a real audience, or their "- Topic" channel) and it can be embedded,
 * and appends it to src/lib/content/music-catalog.json. Needs YOUTUBE_API_KEY in .env.local.
 *
 *   npm run music:resolve -- --language ru
 *
 * Candidates: scripts/music-candidates/<language>.json, `[{ "style": "rock", "artist": "…", "title": "…" }]`.
 * A search costs 100 units of the daily 10 000: about 100 songs a day. Songs already in the
 * catalogue are skipped, so the script can be run again the next day.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { z } from "zod";
import { pickOfficialVideo, trustedChannel, type SearchResult } from "@/lib/content/music-resolve";
import { languageSchema } from "@/lib/schemas/common";
import { musicStyleSchema, musicTrackSchema, type MusicTrack } from "@/lib/schemas/music";

const CATALOG_PATH = "src/lib/content/music-catalog.json";
const API = "https://www.googleapis.com/youtube/v3";

const { values } = parseArgs({ options: { language: { type: "string" } } });
const language = languageSchema.parse(values.language);
const key = process.env.YOUTUBE_API_KEY;
if (!key) {
  console.error("YOUTUBE_API_KEY manquante dans .env.local");
  process.exit(1);
}

const candidates = z
  .array(
    z.object({
      style: musicStyleSchema,
      artist: z.string().min(1),
      title: z.string().min(1),
      /** Other spellings of the artist's channel (Latin script, uppercase…). */
      aliases: z.array(z.string().min(1)).optional(),
    }),
  )
  .parse(JSON.parse(readFileSync(`scripts/music-candidates/${language}.json`, "utf8")));
const catalog: MusicTrack[] = musicTrackSchema.array().parse(JSON.parse(readFileSync(CATALOG_PATH, "utf8")));
const known = (artist: string, title: string) =>
  catalog.some((t) => t.language === language && t.artist === artist && t.title === title);

class QuotaExceeded extends Error {}

async function call(path: string, params: Record<string, string>): Promise<unknown> {
  const url = `${API}/${path}?${new URLSearchParams({ ...params, key: key! })}`;
  const response = await fetch(url, { signal: AbortSignal.timeout(15_000) });
  const body = (await response.json()) as { error?: { errors?: { reason?: string }[]; message?: string } };
  if (response.status === 403 && body.error?.errors?.some((e) => e.reason === "quotaExceeded")) throw new QuotaExceeded();
  if (!response.ok) throw new Error(`${path}: HTTP ${response.status} ${body.error?.message ?? ""}`);
  return body;
}

async function search(artist: string, title: string): Promise<SearchResult[]> {
  const body = (await call("search", {
    part: "snippet",
    type: "video",
    videoCategoryId: "10",
    maxResults: "5",
    q: `${artist} ${title}`,
  })) as { items: { id: { videoId: string }; snippet: { channelTitle: string; channelId: string; title: string } }[] };
  return body.items.map((i) => ({
    videoId: i.id.videoId,
    channelTitle: i.snippet.channelTitle,
    channelId: i.snippet.channelId,
    title: i.snippet.title,
  }));
}

async function channelTrusted(channelId: string, title: string): Promise<boolean> {
  const body = (await call("channels", { part: "statistics", id: channelId })) as {
    items: { statistics: { subscriberCount?: string; hiddenSubscriberCount: boolean } }[];
  };
  const stats = body.items[0]?.statistics;
  if (!stats) return false;
  return trustedChannel({ title, subscriberCount: Number(stats.subscriberCount ?? 0), hiddenSubscriberCount: stats.hiddenSubscriberCount });
}

async function embeddable(videoId: string): Promise<boolean> {
  const body = (await call("videos", { part: "status", id: videoId })) as { items: { status: { embeddable: boolean } }[] };
  return body.items[0]?.status.embeddable === true;
}

const rows: { style: string; chanson: string; résultat: string }[] = [];
try {
  for (const { style, artist, title, aliases } of candidates) {
    if (known(artist, title)) continue;
    const chanson = `${artist} – ${title}`;
    const results = await search(artist, title);
    const official = pickOfficialVideo(results, artist, aliases);
    if (!official) {
      const seen = [...new Set(results.map((r) => r.channelTitle))].slice(0, 3).join(" | ");
      rows.push({ style, chanson, résultat: `rejetée : aucune vidéo de l'artiste (vu : ${seen})` });
      continue;
    }
    if (!(await channelTrusted(official.channelId, official.channel))) {
      rows.push({ style, chanson, résultat: `rejetée : chaîne « ${official.channel} » trop peu suivie` });
      continue;
    }
    if (catalog.some((t) => t.videoId === official.videoId)) {
      rows.push({ style, chanson, résultat: "rejetée : vidéo déjà au catalogue" });
      continue;
    }
    if (!(await embeddable(official.videoId))) {
      rows.push({ style, chanson, résultat: "rejetée : lecture intégrée interdite" });
      continue;
    }
    catalog.push(musicTrackSchema.parse({ language, style, artist, title, ...official }));
    rows.push({ style, chanson, résultat: `gardée (${official.channel})` });
  }
} catch (error) {
  if (!(error instanceof QuotaExceeded)) throw error;
  console.warn("Quota du jour atteint : relance demain, les chansons déjà gardées sont enregistrées.");
} finally {
  catalog.sort((a, b) => a.language.localeCompare(b.language) || a.style.localeCompare(b.style) || a.artist.localeCompare(b.artist));
  writeFileSync(CATALOG_PATH, `${JSON.stringify(catalog, null, 2)}\n`);
  console.table(rows);
}
