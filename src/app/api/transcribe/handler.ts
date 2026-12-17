import "server-only";
import type { DailyLinguaRepository } from "@/lib/data/repository";
import { addDays } from "@/lib/domain/dates";
import type { Language } from "@/lib/schemas/common";
import { SPEECH_LIMITS, acceptedSpeechMime } from "@/lib/schemas/speech";

/** Everything the handler reads from its surroundings, replaceable in tests. */
export interface TranscribeHandlerDeps {
  getRepository: () => Promise<DailyLinguaRepository>;
  transcribe: (audio: Blob, language: Language) => Promise<{ text: string; seconds: number }>;
  apiKey: string | undefined;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function fail(status: number, error: string): Response {
  return Response.json({ error }, { status });
}

/**
 * POST /api/transcribe: the learner's recording of a spoken production, sent to the transcription
 * provider. Every check runs before the provider is called; nothing of the audio is kept. Failed
 * transcriptions are logged too, so the daily cap also bounds retries.
 */
export async function handleTranscribeRequest(request: Request, deps: TranscribeHandlerDeps): Promise<Response> {
  const repo = await deps.getRepository();
  if (repo.isDemo) return fail(403, "Mode démonstration : l’enregistrement n’est pas disponible.");
  if (!deps.apiKey) return fail(503, "La transcription n’est pas disponible pour le moment.");

  const preferences = await repo.getPreferences();
  if (!preferences?.speechConsent) return fail(403, "Donne d’abord ton accord pour envoyer ta voix.");

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return fail(400, "Enregistrement illisible.");
  }
  const sessionId = form.get("sessionId");
  const audio = form.get("audio");
  if (typeof sessionId !== "string" || !UUID.test(sessionId)) return fail(400, "Session inconnue.");
  if (!(audio instanceof Blob)) return fail(400, "Enregistrement manquant.");
  if (!acceptedSpeechMime(audio.type)) return fail(415, "Format d’enregistrement non pris en charge.");
  if (audio.size > SPEECH_LIMITS.maxBytes) return fail(413, "Enregistrement trop long.");

  const session = await repo.getSpeechSession(sessionId);
  if (!session) return fail(404, "Cette session est introuvable.");
  if (session.mode !== "spoken") return fail(400, "Cette production n’est pas orale.");
  const today = await repo.getToday();
  if (session.missionDate !== today && session.missionDate !== addDays(today, -1)) {
    return fail(400, "L’enregistrement n’est possible que le jour de la mission.");
  }
  if ((await repo.countTranscriptionsOn(today)) >= SPEECH_LIMITS.perDay) {
    return fail(429, `Tu as atteint les ${SPEECH_LIMITS.perDay} enregistrements du jour. Écris plutôt ton texte.`);
  }

  try {
    const { text, seconds } = await deps.transcribe(audio, session.language);
    await repo.logTranscription({ sessionId, usedOn: today, seconds: Math.min(seconds, 600) });
    if (!text) return fail(422, "Rien n’a été entendu. Réessaie plus près du micro.");
    return Response.json({ text });
  } catch (error) {
    console.error(error instanceof Error ? error.message : "transcription failed");
    await repo.logTranscription({ sessionId, usedOn: today, seconds: 0 }).catch(() => undefined);
    return fail(503, "La transcription n’a pas abouti. Réessaie, ou écris ton texte.");
  }
}
