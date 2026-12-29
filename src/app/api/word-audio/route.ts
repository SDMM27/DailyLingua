import { getRepository } from "@/lib/data/repository";
import { readAzureSpeech, synthesizeWord } from "@/lib/speech/azure";
import { handleWordAudioRequest } from "./handler";

export const dynamic = "force-dynamic";
/** Above the longest reading (`readingTimeoutMs`). */
export const maxDuration = 60;

export async function POST(request: Request) {
  return handleWordAudioRequest(request, { getRepository, config: readAzureSpeech(), synthesize: synthesizeWord });
}
