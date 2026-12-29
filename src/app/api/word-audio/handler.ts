import "server-only";
import type { DailyLinguaRepository } from "@/lib/data/repository";
import type { Language } from "@/lib/schemas/common";
import { wordAudioSchema } from "@/lib/schemas/speech";
import type { AzureSpeechConfig } from "@/lib/speech/azure";

/** Everything the handler reads from its surroundings, replaceable in tests. */
export interface WordAudioHandlerDeps {
  getRepository: () => Promise<Pick<DailyLinguaRepository, "isDemo">>;
  config: AzureSpeechConfig | null;
  synthesize: (text: string, language: Language, config: AzureSpeechConfig) => Promise<ArrayBuffer>;
}

function fail(status: number, error: string): Response {
  return Response.json({ error }, { status });
}

/** POST /api/word-audio: a word, an expression or a corrected text, read by a native voice. The text is in the body, never in a URL. */
export async function handleWordAudioRequest(request: Request, deps: WordAudioHandlerDeps): Promise<Response> {
  const repo = await deps.getRepository();
  if (repo.isDemo) return fail(403, "Mode démonstration : la lecture n’est pas disponible.");
  if (!deps.config) return fail(503, "La lecture n’est pas disponible pour le moment.");

  const parsed = wordAudioSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return fail(400, "Texte illisible.");

  try {
    const audio = await deps.synthesize(parsed.data.text, parsed.data.language, deps.config);
    return new Response(audio, { headers: { "Content-Type": "audio/mpeg", "Cache-Control": "no-store" } });
  } catch (error) {
    console.error(error instanceof Error ? error.message : "word audio failed");
    return fail(503, "La lecture n’a pas abouti. Réessaie.");
  }
}
