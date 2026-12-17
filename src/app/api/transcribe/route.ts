import { getRepository } from "@/lib/data/repository";
import { transcribe } from "@/lib/speech/assemblyai";
import { handleTranscribeRequest } from "./handler";

export const dynamic = "force-dynamic";
// Upload, transcription and polling of up to three minutes of speech: the client stops at 30 s
// and its deletion takes at most 20 s more, within this limit.
export const maxDuration = 60;

export async function POST(request: Request) {
  const apiKey = process.env.ASSEMBLYAI_API_KEY;
  return handleTranscribeRequest(request, {
    getRepository,
    apiKey,
    transcribe: (audio, language) => transcribe(audio, language, { apiKey: apiKey ?? "" }),
  });
}
