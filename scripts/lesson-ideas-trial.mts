/**
 * Draws real lesson ideas from passions, without the app or the database, to judge them. About 0.001 $ per request.
 *
 *   npm run ideas:trial -- it B1 "Napoléon" "La Formule 1" "La cuisine de rue"
 */
import { existingArticles } from "@/lib/content/wikipedia";
import { createFailoverParseClient } from "@/lib/generation/anthropic-client";
import { DEFAULT_MISSION_MODEL, readCustomLessonConfig } from "@/lib/generation/config";
import { suggestLessonIdeas, type IdeasParseClient } from "@/lib/generation/lesson-ideas";
import { cefrLevelSchema, languageSchema } from "@/lib/schemas/common";

const [language, level, ...passions] = process.argv.slice(2);
if (passions.length === 0) throw new Error("Usage : <langue> <niveau> <passion> …");
const config = readCustomLessonConfig();
if (!config.enabled) throw new Error("Leçons désactivées : ANTHROPIC_API_KEY manquante ou CUSTOM_LESSONS=off");
const start = Date.now();
const result = await suggestLessonIdeas(
  { userId: "trial", isGuest: false, language: languageSchema.parse(language), level: cefrLevelSchema.parse(level), passions, past: [] },
  {
    store: { claim: async () => true, save: async () => {} },
    client: createFailoverParseClient<IdeasParseClient>({ apiKeys: config.apiKeys, timeoutMs: 25_000 }),
    model: DEFAULT_MISSION_MODEL,
    existingArticles: async (lang, titles) => {
      const found = await existingArticles(lang, titles);
      console.log(`articles trouvés : ${found.size}/${titles.length} | absents : ${titles.filter((t) => !found.has(t)).join(", ") || "aucun"}`);
      return found;
    },
    log: console.log,
  },
);
console.log(language, `${Math.round((Date.now() - start) / 1000)} s`, JSON.stringify(result, null, 1));
