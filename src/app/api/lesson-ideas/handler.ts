import "server-only";
import { UserFacingError } from "@/lib/data/errors";
import type { DailyLinguaRepository } from "@/lib/data/repository";
import { requestLessonIdeasInputSchema } from "@/lib/schemas/passion";

export interface LessonIdeasHandlerDeps {
  getRepository: () => Promise<Pick<DailyLinguaRepository, "isDemo" | "requestLessonIdeas">>;
}

/** POST /api/lesson-ideas: new ideas. Not a server action: those run one after the other, and this one takes seconds. */
export async function handleLessonIdeas(request: Request, { getRepository }: LessonIdeasHandlerDeps): Promise<Response> {
  const repo = await getRepository();
  if (repo.isDemo) return Response.json({ error: "Mode démonstration." }, { status: 403 });
  const parsed = requestLessonIdeasInputSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Langue inconnue." }, { status: 400 });
  try {
    return Response.json(await repo.requestLessonIdeas(parsed.data.language));
  } catch (error) {
    if (error instanceof UserFacingError) return Response.json({ error: error.message }, { status: 400 });
    console.error(error instanceof Error ? error.message : "lesson ideas failed");
    return Response.json({ error: "Les idées ne sont pas arrivées." }, { status: 503 });
  }
}
