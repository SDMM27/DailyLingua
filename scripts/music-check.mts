/**
 * Checks, without any key, that every song of the music catalogue still exists and can still be
 * played inside the app (YouTube oEmbed: 200 = ok, 401 = embedding forbidden, 404 = removed).
 *
 *   npm run music:check
 */
import { MUSIC_CATALOG } from "@/lib/content/music-catalog";
import { youtubeWatchUrl } from "@/lib/content/youtube";

const REASONS: Record<number, string> = { 401: "lecture intégrée interdite", 404: "vidéo supprimée ou privée" };
const problems: { langue: string; chanson: string; problème: string }[] = [];

for (const track of MUSIC_CATALOG) {
  const url = `https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(youtubeWatchUrl(track.videoId))}`;
  let problem: string | null = null;
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(15_000) });
    await response.body?.cancel();
    if (!response.ok) problem = REASONS[response.status] ?? `HTTP ${response.status}`;
  } catch (error) {
    problem = error instanceof Error ? error.message : String(error);
  }
  if (problem) problems.push({ langue: track.language, chanson: `${track.artist} – ${track.title}`, problème: problem });
}

console.log(`${MUSIC_CATALOG.length} chanson(s) vérifiée(s), ${problems.length} problème(s).`);
if (problems.length > 0) {
  console.table(problems);
  process.exit(1);
}
