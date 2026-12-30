import { getRepository } from "@/lib/data/repository";
import { handleWordLookupRequest } from "./handler";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(request: Request) {
  return handleWordLookupRequest(request, { getRepository });
}
