/**
 * The in-house music catalogue: songs per language and style, each with its official YouTube video.
 * Filled only by `npm run music:resolve` (which finds and checks the video) and checked by
 * `npm run music:check`. Never add a video id by hand.
 */
import { musicTrackSchema, type MusicTrack } from "@/lib/schemas/music";
import raw from "./music-catalog.json";

export const MUSIC_CATALOG: readonly MusicTrack[] = musicTrackSchema.array().parse(raw);
