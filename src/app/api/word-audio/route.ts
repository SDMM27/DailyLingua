import { getRepository } from "@/lib/data/repository";
import { readAzureSpeech, synthesizeWord } from "@/lib/speech/azure";
import { handleWordAudioRequest } from "./handler";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  return handleWordAudioRequest(request, { getRepository, config: readAzureSpeech(), synthesize: synthesizeWord });
}
