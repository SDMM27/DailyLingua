import type { z } from "zod";
import { findImages, findPassages, isQuotedFrom, type SourcePassage } from "@/lib/content/wikipedia";
import { searchPodcasts } from "@/lib/content/podcast-search";
import { searchVideos } from "@/lib/content/youtube-search";
import { languageInfo } from "@/lib/domain/languages";
import type { Language } from "@/lib/schemas/common";
import { customLessonContentSchema, type CustomLessonContent, type CustomLessonStep } from "@/lib/schemas/custom-lesson";
import { createFailoverParseClient } from "./anthropic-client";
import { toGenerationError } from "./claude-generator";
import { DEFAULT_MISSION_MODEL } from "./config";
import {
  LESSON_PLAN_PROMPT,
  LESSON_PODCAST_PROMPT,
  LESSON_REVIEW_PROMPT,
  LESSON_VIDEO_PROMPT,
  LESSON_WRITE_PROMPT,
  buildPlanMessage,
  buildPodcastMessage,
  buildReviewMessage,
  buildVideoMessage,
  buildWriteMessage,
  wireLessonPlanSchema,
  wireLessonReviewSchema,
  wireLessonSchema,
  wirePodcastChoiceSchema,
  wireVideoChoiceSchema,
  type LessonRequest,
  type WireLesson,
  type WireLessonReview,
} from "./custom-lesson";
import { GenerationError } from "./errors";
import { strictOutputFormat } from "./output-format";

/** Dollars per million tokens, input then output (platform.claude.com, 2026-12-30). An unknown model counts as the dearest. */
const PRICES: Record<string, readonly [number, number]> = { "claude-haiku-5-5": [0.1, 0.5], "claude-sonnet-5-6": [2, 10] };
const UNKNOWN_PRICE = [8, 40] as const;

/** Fewer passages than this cannot carry three chapters. */
const MIN_PASSAGES = 4;
const BLANK = "___";

/** The part of the SDK client used here, so tests can inject a fake. */
export interface LessonParseClient {
  messages: {
    parse(params: {
      model: string;
      max_tokens: number;
      system: string;
      messages: { role: "user"; content: string }[];
      output_config: { format: unknown; effort: "low" | "medium" };
    }): Promise<{ parsed_output: unknown; stop_reason: string | null; usage: { input_tokens: number; output_tokens: number } }>;
  };
}

export interface LessonWriterDeps {
  client: LessonParseClient;
  /** Writes and checks the lessons. */
  model: string;
  findPassages: typeof findPassages;
  findImages: typeof findImages;
  searchPodcasts: typeof searchPodcasts;
  /** Null: no video (no YouTube key). */
  searchVideos: ((language: LessonRequest["language"], query: string) => ReturnType<typeof searchVideos>) | null;
  log?: (message: string) => void;
}

export interface WrittenLesson {
  content: CustomLessonContent;
  review: WireLessonReview;
}

export function createLessonWriterDeps(options: {
  apiKeys: string[];
  model: string;
  youtubeKey: string | null;
  log?: (message: string) => void;
}): LessonWriterDeps {
  const { youtubeKey } = options;
  return {
    client: createFailoverParseClient<LessonParseClient>({ apiKeys: options.apiKeys, timeoutMs: 100_000 }),
    model: options.model,
    findPassages,
    findImages,
    searchPodcasts,
    searchVideos: youtubeKey ? (language, query) => searchVideos(language, query, youtubeKey) : null,
    log: options.log,
  };
}

/** Null when the lesson can be shown, otherwise what is wrong with it. */
export function lessonDefect(lesson: WireLesson, passages: readonly SourcePassage[], language: Language): string | null {
  if (lesson.chapters.length !== 3) return "not three chapters";
  const proven = lesson.chapters.every((chapter) =>
    chapter.evidence.some(({ passage, quote }) => isQuotedFrom(quote, passages.find((p) => p.id === passage), language)),
  );
  if (!proven) return "a chapter without a true quotation of its sources";
  const { sentence_with_blank: sentence, answer, distractors } = lesson.gap;
  if (sentence.split(BLANK).length !== 2 || new Set([answer, ...distractors]).size !== 3) return "unusable gap exercise";
  return null;
}

/** The three words of the gap exercise, always in the same order for a lesson: alphabetical, so the answer has no fixed place. */
function toContent(lesson: WireLesson, passages: readonly SourcePassage[]): Omit<CustomLessonContent, "videoId" | "podcast" | "doubts"> {
  const byId = new Map(passages.map((p) => [p.id, p]));
  const cited = lesson.chapters.map((c) => c.evidence.flatMap((e) => byId.get(e.passage) ?? []));
  const [before, after] = lesson.gap.sentence_with_blank.split(BLANK);
  return {
    title: lesson.title_fr,
    hook: lesson.hook,
    scale: lesson.scale && { question: lesson.scale.question_fr, left: lesson.scale.left_fr, right: lesson.scale.right_fr },
    chapters: lesson.chapters.map((c) => ({
      label: c.label_fr,
      title: c.title_fr,
      highlight: c.highlight,
      paragraphs: c.paragraphs.filter((p) => p.trim() !== ""),
      image: null,
    })),
    watchFor: lesson.video_watch_for_fr,
    gap: { before, after, answer: lesson.gap.answer, choices: [lesson.gap.answer, ...lesson.gap.distractors].sort() },
    opinion: { question: lesson.opinion.question, questionFr: lesson.opinion.question_fr },
    takeaways: lesson.takeaways_fr,
    nextSubjects: lesson.next_subjects_fr,
    sources: [...new Map(cited.flat().map((p) => [p.url, { title: p.article, url: p.url }])).values()],
  };
}

/**
 * Replaces `text` by `correction` in the strings of `value`, only when it is there exactly once and as whole
 * words: a short text such as « gli » is also inside other words, or right elsewhere.
 */
function replaceOnce<T>(value: T, text: string, correction: string, language: Language): { value: T; done: boolean } {
  const wordCharacter = /[\p{L}\p{M}\p{N}]/u;
  const { unspaced } = languageInfo(language);
  const cutsWord = (edge: string | undefined, next: string | undefined) =>
    !unspaced && edge !== undefined && next !== undefined && wordCharacter.test(edge) && wordCharacter.test(next);
  let count = 0;
  const walk = (node: unknown): unknown => {
    if (typeof node === "string") {
      let result = "";
      let from = 0;
      for (let at = node.indexOf(text); at !== -1; at = node.indexOf(text, at + text.length)) {
        const end = at + text.length;
        if (cutsWord(text[0], node[at - 1]) || cutsWord(text.at(-1), node[end])) continue;
        count += 1;
        result += node.slice(from, at) + correction;
        from = end;
      }
      return result + node.slice(from);
    }
    if (Array.isArray(node)) return node.map(walk);
    if (typeof node === "object" && node !== null) return Object.fromEntries(Object.entries(node).map(([k, v]) => [k, walk(v)]));
    return node;
  };
  const replaced = walk(value) as T;
  return count === 1 ? { value: replaced, done: true } : { value, done: false };
}

/** Applies the serious corrections of the review; the factual problems it cannot correct are listed in `doubts`. */
export function applyReview(lesson: WireLesson, review: WireLessonReview, language: Language): { lesson: WireLesson; doubts: string[] } {
  // The passages, their quotations and the exercise stay as they were written.
  const { gap, ...rest } = lesson;
  const evidence = lesson.chapters.map((c) => c.evidence);
  let texts = { ...rest, chapters: lesson.chapters.map((c) => ({ ...c, evidence: [] as (typeof c)["evidence"] })) };
  const doubts: string[] = [];
  const correct = (text: string, correction: string): boolean => {
    if (text.trim() === "" || correction.trim() === "") return false;
    const result = replaceOnce(texts, text, correction, language);
    texts = result.value;
    return result.done;
  };
  for (const p of review.fact_problems) if (p.serious && !correct(p.text, p.correction)) doubts.push(p.problem_fr);
  for (const p of review.language_problems) if (p.serious) correct(p.text, p.correction);
  return { lesson: { ...texts, gap, chapters: texts.chapters.map((c, i) => ({ ...c, evidence: evidence[i] })) }, doubts };
}

/**
 * Writes a lesson: searches, sources, text, check, pictures, video and podcast. Throws when the lesson cannot
 * be written; the pictures, the video and the podcast are optional. `onCost` receives the dollars spent, also on a failure
 * (then at most: the real usage of an answer that was cut off or lost is unknown).
 */
export async function writeCustomLesson(
  request: LessonRequest,
  deps: LessonWriterDeps,
  { onStep, onCost }: { onStep?: (step: CustomLessonStep) => Promise<void>; onCost?: (dollars: number) => void } = {},
): Promise<WrittenLesson> {
  async function ask<S extends z.ZodType>(schema: S, model: string, maxTokens: number, system: string, content: string): Promise<z.infer<S>> {
    const [input, output] = PRICES[model] ?? UNKNOWN_PRICE;
    let response;
    try {
      response = await deps.client.messages.parse({
        model,
        max_tokens: maxTokens,
        system,
        messages: [{ role: "user", content }],
        output_config: { format: strictOutputFormat(schema), effort: maxTokens > 4000 ? "medium" : "low" },
      });
    } catch (error) {
      const failure = toGenerationError(error);
      // The API bills an answer it wrote, even when it never reached us or could not be read.
      if (["invalid_output", "timeout", "network"].includes(failure.reason)) {
        onCost?.((((system.length + content.length) / 2) * input + maxTokens * output) / 1e6);
      }
      throw failure;
    }
    onCost?.((response.usage.input_tokens * input + response.usage.output_tokens * output) / 1e6);
    if (response.stop_reason === "refusal") throw new GenerationError("refusal", "Claude a refusé d’écrire la leçon");
    if (response.stop_reason === "max_tokens") throw new GenerationError("max_tokens", "Claude : leçon tronquée (max_tokens)");
    const parsed = schema.safeParse(response.parsed_output);
    if (!parsed.success) throw new GenerationError("invalid_output", "Claude : leçon illisible");
    return parsed.data;
  }

  const plan = await ask(wireLessonPlanSchema, deps.model, 3000, LESSON_PLAN_PROMPT, buildPlanMessage(request));
  const queries = plan.wikipedia_queries.map((q) => q.trim()).filter(Boolean).slice(0, 3);
  const passages = await deps.findPassages(request.language, queries);
  if (passages.length < MIN_PASSAGES) throw new GenerationError("invalid_output", "Wikipédia : pas assez de sources sur ce sujet");

  await onStep?.("writing");
  const write = () => ask(wireLessonSchema, deps.model, 16_000, LESSON_WRITE_PROMPT, buildWriteMessage(request, passages));
  let draft = await write();
  let defect = lessonDefect(draft, passages, request.language);
  if (defect) {
    deps.log?.(`custom lesson written again: ${defect}`);
    draft = await write();
    defect = lessonDefect(draft, passages, request.language);
    if (defect) throw new GenerationError("invalid_output", `Leçon inutilisable : ${defect}`);
  }

  await onStep?.("checking");
  const review = await ask(wireLessonReviewSchema, deps.model, 12_000, LESSON_REVIEW_PROMPT, buildReviewMessage(request, draft, passages));
  const { lesson, doubts } = applyReview(draft, review, request.language);

  await onStep?.("illustrating");
  const content = toContent(lesson, passages);
  const optional = async <T>(what: string, work: () => Promise<T>, otherwise: T): Promise<T> => {
    try {
      return await work();
    } catch (error) {
      deps.log?.(`custom lesson without ${what}: ${error instanceof Error ? error.message : "unexpected error"}`);
      return otherwise;
    }
  };
  const [images, videoId, podcast] = await Promise.all([
    optional("pictures", () => deps.findImages(request.language, content.sources.map((s) => s.title)), new Map()),
    optional(
      "video",
      async () => {
        const videos = (await deps.searchVideos?.(request.language, plan.video_query)) ?? [];
        if (videos.length === 0) return null;
        const { number } = await ask(wireVideoChoiceSchema, DEFAULT_MISSION_MODEL, 3000, LESSON_VIDEO_PROMPT, buildVideoMessage(request, lesson, videos));
        return number === null ? null : (videos[number - 1]?.id ?? null);
      },
      null,
    ),
    optional(
      "podcast",
      async () => {
        const episodes = await deps.searchPodcasts(request.language, plan.podcast_queries.map((q) => q.trim()).filter(Boolean).slice(0, 2));
        if (episodes.length === 0) return null;
        const choice = await ask(wirePodcastChoiceSchema, DEFAULT_MISSION_MODEL, 3000, LESSON_PODCAST_PROMPT, buildPodcastMessage(request, lesson, episodes));
        const episode = choice.number === null ? undefined : episodes[choice.number - 1];
        if (!episode) return null;
        const { title, show, audioUrl, pageUrl, minutes } = episode;
        return { title, show, audioUrl, pageUrl, minutes, listenFor: choice.listen_for_fr };
      },
      null,
    ),
  ]);

  // Each picture shows once, in the first chapter that relies on its article.
  const shown = new Set<string>();
  const chapters = content.chapters.map((chapter, i) => {
    const articles = lesson.chapters[i].evidence.flatMap((e) => passages.find((p) => p.id === e.passage)?.article ?? []);
    const article = articles.find((title) => images.has(title) && !shown.has(images.get(title)!.url));
    if (!article) return chapter;
    const image = images.get(article)!;
    shown.add(image.url);
    return { ...chapter, image };
  });
  return { content: customLessonContentSchema.parse({ ...content, chapters, videoId, podcast, doubts }), review };
}
