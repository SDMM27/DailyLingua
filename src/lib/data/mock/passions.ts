import { lessonIdeasSchema, type LessonIdea, type Passion } from "@/lib/schemas/passion";
import { buildMockCustomLesson } from "./custom-lesson";

export const MOCK_PASSIONS: Passion[] = ["Le café", "Napoléon", "La Formule 1", "Cuisine"].map((label, i) => ({
  id: `7a55109e-0000-4000-8000-00000000000${i + 1}`,
  label,
}));

/** The first idea is the example lesson, so that it can be opened in the demo. */
export function buildMockLessonIdeas(): LessonIdea[] {
  const { subject } = buildMockCustomLesson();
  return lessonIdeasSchema.parse([
    { title: "Angelo Moriondo", subject, passion: "Le café", surprise: false },
    { title: "Isola d'Elba", subject: "Napoléon à l’île d’Elbe", passion: "Napoléon", surprise: false },
    { title: "Pechino-Parigi", subject: "Le raid Pékin-Paris de 1907", passion: "La Formule 1", surprise: true },
  ]);
}
