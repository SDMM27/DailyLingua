import "server-only";
import { UserFacingError } from "@/lib/data/errors";
import type { DailyLinguaRepository } from "@/lib/data/repository";
import { createCustomLessonInputSchema } from "@/lib/schemas/custom-lesson";

export interface LessonHandlerDeps {
  getRepository: () => Promise<Pick<DailyLinguaRepository, "isDemo" | "createCustomLesson">>;
}

/**
 * POST /api/lessons: starts a lesson on a chosen subject and answers at once. Not a server action: the
 * writing goes on after the response, for longer than the pages may run.
 */
export async function handleCreateLesson(request: Request, { getRepository }: LessonHandlerDeps): Promise<Response> {
  const repo = await getRepository();
  if (repo.isDemo) return Response.json({ error: "Mode démonstration." }, { status: 403 });
  const parsed = createCustomLessonInputSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Écris un sujet de 2 à 120 caractères." }, { status: 400 });
  try {
    return Response.json(await repo.createCustomLesson(parsed.data));
  } catch (error) {
    if (error instanceof UserFacingError) return Response.json({ error: error.message }, { status: 400 });
    console.error(error instanceof Error ? error.message : "custom lesson failed");
    return Response.json({ error: "La leçon n’a pas pu démarrer." }, { status: 503 });
  }
}
