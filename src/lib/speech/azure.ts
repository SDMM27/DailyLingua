/**
 * Words and corrected texts read aloud by the native neural voices of Azure Speech. Only the text and its
 * language leave the server: neither the learner's name nor their account is sent. Server only: the key never reaches the browser.
 */
import { languageInfo } from "@/lib/domain/languages";
import { readingTimeoutMs } from "@/lib/domain/reading-timeout";
import type { Language } from "@/lib/schemas/common";

export interface AzureSpeechConfig {
  key: string;
  region: string;
}

/** Null when the service is not configured (« Écouter » then uses the voice of the device). */
export function readAzureSpeech(source: Record<string, string | undefined> = process.env): AzureSpeechConfig | null {
  const key = source.AZURE_SPEECH_KEY?.trim();
  const region = source.AZURE_SPEECH_REGION?.trim();
  // The region is part of the host the key is sent to.
  return key && region && /^[a-z0-9]+$/i.test(region) ? { key, region } : null;
}

const XML_ENTITIES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" };
const escapeXml = (text: string) => text.replace(/[&<>"']/g, (char) => XML_ENTITIES[char]);

/** The MP3 of `text` read in `language`; throws when Azure refuses or does not answer in time. */
export async function synthesizeWord(
  text: string,
  language: Language,
  { key, region, fetch: doFetch = fetch }: AzureSpeechConfig & { fetch?: typeof fetch },
): Promise<ArrayBuffer> {
  const { voice } = languageInfo(language);
  const locale = voice.split("-").slice(0, 2).join("-");
  const response = await doFetch(`https://${region}.tts.speech.microsoft.com/cognitiveservices/v1`, {
    method: "POST",
    headers: {
      "Ocp-Apim-Subscription-Key": key,
      "Content-Type": "application/ssml+xml",
      "X-Microsoft-OutputFormat": "audio-24khz-48kbitrate-mono-mp3",
      "User-Agent": "dailylingua-audio",
    },
    body: `<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="${locale}"><voice name="${voice}">${escapeXml(text)}</voice></speak>`,
    signal: AbortSignal.timeout(readingTimeoutMs(text)),
  });
  if (!response.ok) throw new Error(`Azure Speech: ${response.status}`);
  const audio = await response.arrayBuffer();
  if (audio.byteLength === 0) throw new Error("Azure Speech: empty audio");
  return audio;
}
