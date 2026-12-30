import "server-only";
import type { DailyLinguaRepository } from "@/lib/data/repository";
import { lookUpWordInputSchema } from "@/lib/schemas/vocabulary";

export interface WordLookupHandlerDeps {
  getRepository: () => Promise<Pick<DailyLinguaRepository, "isDemo" | "lookUpWord">>;
}

/**
 * POST /api/word-lookup: the meaning of a word touched in a text. Not a server action: Next.js runs
 * those one after the other, and a slow answer of the model would hold back the saves of the mission.
 */
export async function handleWordLookupRequest(request: Request, { getRepository }: WordLookupHandlerDeps): Promise<Response> {
  const repo = await getRepository();
  if (repo.isDemo) return Response.json({ error: "Mode démonstration." }, { status: 403 });
  const parsed = lookUpWordInputSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Mot illisible." }, { status: 400 });
  try {
    return Response.json(await repo.lookUpWord(parsed.data), { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error(error instanceof Error ? error.message : "word lookup failed");
    return Response.json({ error: "La recherche du mot n’a pas abouti." }, { status: 503 });
  }
}
