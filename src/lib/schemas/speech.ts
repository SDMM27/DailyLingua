import { z } from "zod";
import { languageSchema, type CefrLevel } from "./common";
import { WRITING_FEEDBACK_LIMITS } from "./writing-feedback";

/** Limits of recorded speaking: length by level, upload size and transcriptions per day. */
export const SPEECH_LIMITS = {
  /** Largest upload accepted (Vercel functions refuse bodies over 4.5 MB). */
  maxBytes: 4_000_000,
  /** Transcriptions a learner can ask per day (failed ones count). */
  perDay: 6,
  maxSeconds: { A1: 60, A2: 60, B1: 120, B2: 180, C1: 180, C2: 180 } satisfies Record<CefrLevel, number>,
} as const;

/**
 * Largest upload for a level: its longest recording at 128 kbit/s (16 kB/s, above what browsers
 * record speech at) plus room for the container, within the overall limit. The size bounds the
 * length the provider bills before anything is sent.
 */
export function maxSpeechBytes(level: CefrLevel): number {
  return Math.min(SPEECH_LIMITS.maxBytes, SPEECH_LIMITS.maxSeconds[level] * 16_000 + 64_000);
}

/** Recording formats accepted: iOS Safari records MP4/AAC, Chrome and Firefox WebM or Ogg/Opus. */
export const SPEECH_MIME_TYPES = ["audio/mp4", "audio/webm", "audio/ogg"] as const;

/** The base type of a recording's MIME (`audio/webm;codecs=opus` → `audio/webm`), or null if refused. */
export function acceptedSpeechMime(type: string): (typeof SPEECH_MIME_TYPES)[number] | null {
  const base = type.split(";")[0].trim().toLowerCase();
  return SPEECH_MIME_TYPES.find((t) => t === base) ?? null;
}

/** A word, an expression or a corrected text to read aloud (`/api/word-audio`), as long as a native version can be. */
export const wordAudioSchema = z.object({
  language: languageSchema,
  text: z.string().trim().min(1).max(WRITING_FEEDBACK_LIMITS.nativeVersion),
});

/** How long the voice may take to read `text`: 8 s for a word, 43 s for the longest text. */
export function readingTimeoutMs(text: string): number {
  return 8000 + text.length * 10;
}

export const speechConsentInputSchema = z.boolean();
