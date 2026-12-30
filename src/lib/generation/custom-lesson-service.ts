import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, Json } from "@/lib/supabase/database.types";
import {
  CUSTOM_LESSON_LEVELS,
  type CreateCustomLessonResult,
  type CustomLessonContent,
  type CustomLessonStep,
} from "@/lib/schemas/custom-lesson";
import type { LessonRequest } from "./custom-lesson";
import { GenerationError } from "./errors";
import { writeCustomLesson, type LessonWriterDeps } from "./write-custom-lesson";

export interface CustomLessonStore {
  /** The id of the new lesson, or why there is none. */
  claim(userId: string, request: LessonRequest, cap: number): Promise<{ id: string } | "busy" | "limit">;
  setStep(id: string, step: CustomLessonStep): Promise<void>;
  finish(id: string, content: CustomLessonContent): Promise<void>;
  fail(id: string): Promise<void>;
  /** Records what the lesson cost. */
  recordCost(id: string, dollars: number): Promise<void>;
  /** Gives the lesson of the month back. */
  refund(id: string): Promise<void>;
}

export interface StartCustomLessonRequest extends LessonRequest {
  userId: string;
  isGuest: boolean;
}

/** The route may run for 300 s (`maxDuration`): give up before, while there is time to say so. */
const DEADLINE_MS = 270_000;

function beforeDeadline<T>(work: Promise<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout>;
  const deadline = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new GenerationError("timeout", "Leçon : délai dépassé")), DEADLINE_MS);
  });
  return Promise.race([work, deadline]).finally(() => clearTimeout(timer));
}

/**
 * Reserves a lesson and hands its writing over to `later` (after the response). The lesson of a user
 * who leaves the page is still written.
 */
export async function startCustomLesson(
  { userId, isGuest, ...request }: StartCustomLessonRequest,
  deps: {
    store: CustomLessonStore;
    writer: LessonWriterDeps;
    cap: number;
    later: (work: () => Promise<void>) => void;
    log?: (message: string) => void;
  },
): Promise<CreateCustomLessonResult> {
  if (isGuest) return { status: "guest" };
  if (!CUSTOM_LESSON_LEVELS.includes(request.level)) return { status: "level" };
  const claimed = await deps.store.claim(userId, request, deps.cap);
  if (typeof claimed === "string") return { status: claimed };
  const { id } = claimed;
  deps.later(async () => {
    let dollars = 0;
    // Until then only the searches were planned: a subject without sources costs less than a cent.
    let writing = false;
    try {
      const { content } = await beforeDeadline(
        writeCustomLesson(request, deps.writer, {
          onStep: (step) => {
            writing = true;
            return deps.store.setStep(id, step);
          },
          onCost: (spent) => (dollars += spent),
        }),
      );
      await deps.store.finish(id, content);
    } catch (error) {
      // Only the reason: never the subject, nor the raw error (see GenerationError).
      const reason = error instanceof GenerationError ? `${error.reason}: ${error.message}` : error instanceof Error ? error.message : "?";
      deps.log?.(`custom lesson failed (${request.language}): ${reason.slice(0, 200)}`);
      await deps.store.fail(id);
    } finally {
      await (writing ? deps.store.recordCost(id, dollars) : deps.store.refund(id));
    }
  });
  return { status: "started", id };
}

export function createSupabaseCustomLessonStore(client: SupabaseClient<Database>): CustomLessonStore {
  const check = ({ error }: { error: { message: string } | null }) => {
    if (error) throw new Error(`Supabase (leçon sur mesure) : ${error.message}`);
  };
  return {
    async claim(userId, { language, level, subject }, cap) {
      const { data, error } = await client.rpc("claim_custom_lesson", {
        p_user_id: userId,
        p_language: language,
        p_level: level,
        p_subject: subject,
        p_cap: cap,
      });
      check({ error });
      return data === "busy" || data === "limit" ? data : { id: data! };
    },
    async setStep(id, step) {
      check(await client.from("custom_lessons").update({ step }).eq("id", id));
    },
    async finish(id, content) {
      check(await client.from("custom_lessons").update({ status: "ready", lesson: content as unknown as Json }).eq("id", id));
    },
    async fail(id) {
      check(await client.from("custom_lessons").update({ status: "failed" }).eq("id", id));
    },
    async recordCost(id, dollars) {
      check(await client.from("custom_lesson_usage").update({ cost_usd: dollars }).eq("lesson_id", id));
    },
    async refund(id) {
      check(await client.from("custom_lesson_usage").delete().eq("lesson_id", id));
    },
  };
}
