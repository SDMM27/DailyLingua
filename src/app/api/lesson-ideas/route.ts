import { getRepository } from "@/lib/data/repository";
import { handleLessonIdeas } from "./handler";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(request: Request) {
  return handleLessonIdeas(request, { getRepository });
}
