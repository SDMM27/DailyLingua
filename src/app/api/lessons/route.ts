import { getRepository } from "@/lib/data/repository";
import { handleCreateLesson } from "./handler";

export const dynamic = "force-dynamic";
/** The lesson is written after the response, within this time. */
export const maxDuration = 300;

export async function POST(request: Request) {
  return handleCreateLesson(request, { getRepository });
}
