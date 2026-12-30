/**
 * Trial of « leçon sur mesure » before any screen is built: writes a few lessons, checks their
 * quotes, has a stronger model review them and counts the tokens. Nothing is saved in the database.
 *
 *   npx tsx --env-file-if-exists=.env.local scripts/lesson-trial.mts <output folder>
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import type { z } from "zod";
import { findPassages, isQuotedFrom, type SourcePassage } from "@/lib/content/wikipedia";
import { createFailoverParseClient } from "@/lib/generation/anthropic-client";
import { DEFAULT_MISSION_MODEL, readApiKeys } from "@/lib/generation/config";
import {
  LESSON_PLAN_PROMPT,
  LESSON_REVIEW_PROMPT,
  LESSON_WRITE_PROMPT,
  buildPlanMessage,
  buildReviewMessage,
  buildWriteMessage,
  wireLessonPlanSchema,
  wireLessonReviewSchema,
  wireLessonSchema,
  type LessonRequest,
} from "@/lib/generation/custom-lesson";
import { strictOutputFormat } from "@/lib/generation/output-format";

const REVIEW_MODEL = "claude-sonnet-5-6";
const TRIALS: (LessonRequest & { name: string })[] = [
  { name: "napoleon-ru", subject: "Napoléon vu par les Russes", language: "ru", level: "B2" },
  { name: "espace-ru", subject: "La course à l'espace côté soviétique", language: "ru", level: "C1" },
  { name: "cafe-it", subject: "L'histoire du café espresso", language: "it", level: "B1" },
  { name: "bauhaus-de", subject: "Le Bauhaus", language: "de", level: "B2" },
  { name: "football-es", subject: "Le football en Argentine", language: "es", level: "B1" },
];

const output = process.argv[2];
if (!output) throw new Error("Dossier de sortie manquant");
mkdirSync(output, { recursive: true });
const client = createFailoverParseClient({ apiKeys: readApiKeys(), timeoutMs: 120_000 });

type Usage = { step: string; model: string; input: number; output: number; seconds: number };

async function ask<S extends z.ZodType>(
  usage: Usage[],
  step: string,
  model: string,
  schema: S,
  system: string,
  content: string,
): Promise<z.infer<S>> {
  const start = Date.now();
  const response = await client.messages.parse({
    model,
    max_tokens: 32_000,
    system,
    messages: [{ role: "user", content }],
    output_config: { format: strictOutputFormat(schema), effort: step === "plan" ? "low" : "medium" },
  });
  usage.push({
    step,
    model,
    input: response.usage.input_tokens,
    output: response.usage.output_tokens,
    seconds: Math.round((Date.now() - start) / 100) / 10,
  });
  if (!response.parsed_output) throw new Error(`${step}: ${response.stop_reason}`);
  return response.parsed_output;
}

/** Passages are kept on disk, so that comparing writers does not query Wikipedia again. */
async function sources({ name, ...request }: (typeof TRIALS)[number]): Promise<SourcePassage[]> {
  const file = path.join(output, `${name}.sources.json`);
  if (existsSync(file)) return JSON.parse(readFileSync(file, "utf8")) as SourcePassage[];
  const plan = await ask([], "plan", REVIEW_MODEL, wireLessonPlanSchema, LESSON_PLAN_PROMPT, buildPlanMessage(request));
  const queries = plan.wikipedia_queries.map((q) => q.trim()).filter(Boolean).slice(0, 3);
  const passages = await findPassages(request.language, queries);
  console.log(`${name}: ${queries.join(" / ")} → ${[...new Set(passages.map((p) => p.article))].join(", ")} | vidéo : ${plan.video_query}`);
  writeFileSync(file, JSON.stringify(passages, null, 2));
  return passages;
}

async function run(trial: (typeof TRIALS)[number], writer: string, found: Promise<SourcePassage[]>): Promise<void> {
  const { name, ...request } = trial;
  const passages = await found;
  const usage: Usage[] = [];
  const write = () => ask(usage, "write", writer, wireLessonSchema, LESSON_WRITE_PROMPT, buildWriteMessage(request, passages));
  const lesson = await write().catch(write);
  const evidence = lesson.chapters.flatMap((c) => c.evidence);
  const falseQuotes = evidence.filter((e) => !isQuotedFrom(e.quote, passages.find((p) => p.id === e.passage)));
  const review = await ask(usage, "review", REVIEW_MODEL, wireLessonReviewSchema, LESSON_REVIEW_PROMPT, buildReviewMessage(request, lesson, passages));
  const label = `${name}.${writer.split("-")[1]}`;
  writeFileSync(path.join(output, `${label}.json`), JSON.stringify({ request, usage, falseQuotes, review, lesson }, null, 2));
  const serious = (list: { serious: boolean }[]) => `${list.filter((p) => p.serious).length}/${list.length}`;
  console.log(
    `${label}: citations fausses ${falseQuotes.length}/${evidence.length} | faits graves ${serious(review.fact_problems)}` +
      ` | langue grave ${serious(review.language_problems)} | niveau ${review.level_fits} | intérêt ${review.interest}/5 | ` +
      usage.map((u) => `${u.step} ${u.input}+${u.output} ${u.seconds}s`).join(", "),
  );
}

const jobs = TRIALS.flatMap((trial, index) => {
  const found = sources(trial);
  // The small model on the first two subjects only: enough to compare.
  const writers = index < 2 ? [REVIEW_MODEL, DEFAULT_MISSION_MODEL] : [REVIEW_MODEL];
  return writers.map((writer) => ({ label: `${trial.name} (${writer})`, done: run(trial, writer, found) }));
});
const results = await Promise.allSettled(jobs.map((job) => job.done));
results.forEach((result, i) => {
  // Only the message: an SDK error can carry request details.
  if (result.status === "rejected") console.log(`${jobs[i].label}: ÉCHEC ${result.reason instanceof Error ? result.reason.message.slice(0, 200) : "?"}`);
});
console.log("clé YouTube :", process.env.YOUTUBE_API_KEY ? "présente" : "absente");
