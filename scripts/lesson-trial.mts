/**
 * Writes real lessons on a chosen subject without the app or the database, to judge their quality and cost.
 * About 0.11 $ per lesson.
 *
 *   npm run lesson:trial -- <output folder> ru B2 "Napoléon vu par les Russes" [it B1 "L’espresso" …]
 */
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { z } from "zod";
import { readCustomLessonConfig } from "@/lib/generation/config";
import { createLessonWriterDeps, writeCustomLesson } from "@/lib/generation/write-custom-lesson";
import { cefrLevelSchema, languageSchema } from "@/lib/schemas/common";

const [output, ...args] = process.argv.slice(2);
if (!output || args.length === 0 || args.length % 3 !== 0) throw new Error("Usage : <dossier> <langue> <niveau> <sujet> …");
const config = readCustomLessonConfig();
if (!config.enabled) throw new Error("Leçons désactivées : ANTHROPIC_API_KEY manquante ou CUSTOM_LESSONS=off");
mkdirSync(output, { recursive: true });
console.log("clé YouTube :", config.youtubeKey ? "présente" : "absente");

const requests = Array.from({ length: args.length / 3 }, (_, i) => ({
  language: languageSchema.parse(args[i * 3]),
  level: cefrLevelSchema.parse(args[i * 3 + 1]),
  subject: z.string().min(2).parse(args[i * 3 + 2]),
}));
await Promise.all(
  requests.map(async (request, i) => {
    const start = Date.now();
    const label = `${i + 1}. ${request.subject} (${request.language} ${request.level})`;
    let dollars = 0;
    try {
      const { content, review } = await writeCustomLesson(request, createLessonWriterDeps({ ...config, log: (m) => console.log(label, m) }), {
        onCost: (spent) => (dollars += spent),
      });
      writeFileSync(path.join(output, `${i + 1}.json`), JSON.stringify({ request, content, review }, null, 2));
      const serious = (list: { serious: boolean }[]) => list.filter((p) => p.serious).length;
      console.log(
        `${label}: ${Math.round((Date.now() - start) / 1000)} s, ${dollars.toFixed(3)} $ | faits graves ${serious(review.fact_problems)} (non corrigés ${content.doubts.length})` +
          ` | langue ${serious(review.language_problems)} | intérêt ${review.interest}/5 | images ${content.chapters.filter((c) => c.image).length} | vidéo ${content.videoId ?? "aucune"} | podcast ${content.podcast ? `${content.podcast.show} : ${content.podcast.title} (${content.podcast.minutes} min)` : "aucun"}`,
      );
    } catch (error) {
      console.log(`${label}: ÉCHEC après ${dollars.toFixed(3)} $ : ${error instanceof Error ? error.message.slice(0, 300) : "?"}`);
    }
  }),
);
