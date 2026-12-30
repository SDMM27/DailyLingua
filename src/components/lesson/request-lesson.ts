import type { Language } from "@/lib/schemas/common";
import { createCustomLessonResultSchema, type CreateCustomLessonResult } from "@/lib/schemas/custom-lesson";

const FAILED = "La leçon n’a pas pu démarrer. Vérifie ta connexion et réessaie.";
const REFUSALS: Record<Exclude<CreateCustomLessonResult["status"], "started">, string> = {
  guest: "Crée ton compte pour avoir des leçons sur mesure.",
  level: "Les leçons sur mesure commencent au niveau B1.",
  busy: "Une leçon est déjà en préparation. Elle sera bientôt dans tes leçons sur mesure.",
  limit: "Le nombre de nouvelles leçons est atteint pour le moment. Tu peux relire les tiennes autant que tu veux.",
  unavailable: "Les leçons sur mesure ne sont pas disponibles pour le moment.",
};

/** Asks for a lesson: its id, or a message for the learner. */
export async function requestLesson(subject: string, language: Language): Promise<{ id: string } | { error: string }> {
  try {
    const response = await fetch("/api/lessons", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ subject, language }),
      signal: AbortSignal.timeout(20_000),
    });
    if (!response.ok) return { error: FAILED };
    const result = createCustomLessonResultSchema.parse(await response.json());
    return result.status === "started" ? { id: result.id } : { error: REFUSALS[result.status] };
  } catch {
    return { error: FAILED };
  }
}
