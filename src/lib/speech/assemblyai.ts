/**
 * Speech transcription with AssemblyAI, on its EU endpoint only (audio and text stay in the EU).
 * The uploaded audio and the transcript are deleted there as soon as the text is read, whatever
 * happens. No prompt is sent: the learner's mistakes must be transcribed as said, not smoothed.
 * Server only: the API key never reaches the browser.
 */
import type { Language } from "@/lib/schemas/common";

const HOST = "https://api.eu.assemblyai.com";

/** Languages covered by AssemblyAI-STT-3.7; the others of the registry by Universal-2. */
const STT_3_7: ReadonlySet<Language> = new Set<Language>(["es", "de", "en", "it", "pt", "nl", "ru", "ro", "sv", "tr", "ar", "ja", "ko", "zh"]);

export class SpeechUnavailableError extends Error {}

export function speechModelFor(language: Language): "assemblyai-stt-3-7" | "universal-2" {
  return STT_3_7.has(language) ? "assemblyai-stt-3-7" : "universal-2";
}

export interface TranscribeDeps {
  apiKey: string;
  fetch?: typeof fetch;
  /** Delay between two status checks. */
  pollMs?: number;
  /** Longest wait for the transcript, upload included. */
  timeoutMs?: number;
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export async function transcribe(
  audio: Blob,
  language: Language,
  { apiKey, fetch: doFetch = fetch, pollMs = 1000, timeoutMs = 45_000 }: TranscribeDeps,
): Promise<{ text: string; seconds: number }> {
  const deadline = Date.now() + timeoutMs;
  const headers = { authorization: apiKey };
  async function call(path: string, init: RequestInit): Promise<Record<string, unknown>> {
    const response = await doFetch(`${HOST}${path}`, { ...init, headers: { ...headers, ...(init.headers as object) } });
    if (!response.ok) throw new SpeechUnavailableError(`AssemblyAI ${path}: HTTP ${response.status}`);
    return (await response.json()) as Record<string, unknown>;
  }

  const upload = await call("/v2/upload", {
    method: "POST",
    headers: { "content-type": "application/octet-stream" },
    body: await audio.arrayBuffer(),
  });
  let id: string | null = null;
  try {
    const submitted = await call("/v2/transcript", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        audio_url: upload.upload_url,
        language_code: language,
        speech_models: [speechModelFor(language)],
        disfluencies: true,
      }),
    });
    id = String(submitted.id);
    for (;;) {
      const t = await call(`/v2/transcript/${id}`, { method: "GET" });
      if (t.status === "completed") {
        return { text: String(t.text ?? "").trim(), seconds: Math.round(Number(t.audio_duration ?? 0)) };
      }
      if (t.status === "error") throw new SpeechUnavailableError(`AssemblyAI: ${String(t.error ?? "error")}`);
      if (Date.now() >= deadline) throw new SpeechUnavailableError("AssemblyAI: timeout");
      await sleep(pollMs);
    }
  } finally {
    // Deleting the transcript also deletes the uploaded audio (AssemblyAI API reference).
    if (id) await doFetch(`${HOST}/v2/transcript/${id}`, { method: "DELETE", headers }).catch(() => undefined);
  }
}
