import { getRepository } from "@/lib/data/repository";
import { handleLessonIdeas } from "./handler";

export const dynamic = "force-dynamic";
/** The model may be asked twice, 25 s and one retry each time. */
export const maxDuration = 120;

export async function POST(request: Request) {
  return handleLessonIdeas(request, { getRepository });
}
