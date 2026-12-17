/** Choosing the official upload of a song among YouTube search results. Pure: the script does the calls. */

export interface SearchResult {
  videoId: string;
  channelTitle: string;
  title: string;
}

const fold = (text: string) => text.normalize("NFD").replace(/\p{M}+/gu, "").toLowerCase().trim();
const compact = (text: string) => fold(text).replace(/[\s._-]+/g, "");

/**
 * The first result published by the artist: their own channel, YouTube's auto-generated
 * "<artist> - Topic" channel, or their VEVO channel. Null when none is theirs (fan uploads,
 * lyrics channels, compilations are never taken).
 */
export function pickOfficialVideo(
  results: readonly SearchResult[],
  artist: string,
): { videoId: string; channel: string } | null {
  const name = fold(artist);
  const tight = compact(artist);
  const official = results.find(({ channelTitle }) => {
    const channel = fold(channelTitle);
    if (channel === name || channel === `${name} - topic`) return true;
    const packed = compact(channelTitle);
    return packed.endsWith("vevo") && packed.slice(0, -4) === tight;
  });
  return official ? { videoId: official.videoId, channel: official.channelTitle } : null;
}
