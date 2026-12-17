import { z } from "zod";
import { languageSchema } from "./common";

/** Music styles a learner can pick; one list shared by every language. */
export const MUSIC_STYLES = ["pop", "rock", "rap", "electro", "acoustique"] as const;
export const musicStyleSchema = z.enum(MUSIC_STYLES);
export type MusicStyle = z.infer<typeof musicStyleSchema>;

/** One song of the in-house catalogue: its official YouTube video, resolved and checked by a script. */
export const musicTrackSchema = z.object({
  language: languageSchema,
  style: musicStyleSchema,
  artist: z.string().min(1),
  title: z.string().min(1),
  videoId: z.string().regex(/^[A-Za-z0-9_-]{11}$/),
  /** The YouTube channel that published the video (artist, "<artist> - Topic", VEVO or label). */
  channel: z.string().min(1),
  /** Its id: the name alone could be a namesake's. */
  channelId: z.string().regex(/^UC[A-Za-z0-9_-]{22}$/),
});
export type MusicTrack = z.infer<typeof musicTrackSchema>;
