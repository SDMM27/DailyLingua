/**
 * Passages of Wikipedia articles (CC BY-SA 4.0) in the studied language, used as the only factual
 * base of a custom lesson.
 */
import { z } from "zod";
import type { Language } from "@/lib/schemas/common";

export interface SourcePassage {
  /** Short id the model cites: "S1", "S2"… */
  id: string;
  article: string;
  url: string;
  text: string;
}

const LIMITS = { articles: 4, passages: 22, chars: 26_000, minPassage: 120, maxPassage: 1800 };

const searchSchema = z.object({ query: z.object({ search: z.array(z.object({ title: z.string() })) }) });
const extractSchema = z.object({
  query: z.object({ pages: z.record(z.string(), z.object({ title: z.string(), extract: z.string().optional() })) }),
});

const pause = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));
const MAX_WAIT_MS = 65_000;
/** Measured on 2026-12-30: this pace is accepted, thirty requests in a row are not. */
const SPACING_MS = 1100;

/** Wikimedia asks for requests one after the other, and refuses bursts (429). */
let queue: Promise<unknown> = Promise.resolve();

function api(language: Language, params: Record<string, string>): Promise<unknown> {
  const answer = queue.then(() => request(language, params));
  queue = answer.then(() => pause(SPACING_MS), () => pause(SPACING_MS));
  return answer;
}

async function request(language: Language, params: Record<string, string>, retries = 2): Promise<unknown> {
  const url = `https://${language}.wikipedia.org/w/api.php?${new URLSearchParams({ action: "query", format: "json", ...params })}`;
  const response = await fetch(url, {
    headers: { "User-Agent": "language-lesson-generator" },
    signal: AbortSignal.timeout(12_000),
  });
  if (response.status === 429 && retries > 0) {
    const asked = Number(response.headers.get("retry-after")) * 1000 || 5000;
    if (asked <= MAX_WAIT_MS) {
      await pause(asked + 1000);
      return request(language, params, retries - 1);
    }
  }
  if (!response.ok) throw new Error(`wikipedia: HTTP ${response.status} (retry-after ${response.headers.get("retry-after") ?? "?"})`);
  const body = (await response.json()) as { error?: { code?: string } };
  if (body.error?.code?.includes("too-busy") && retries > 0) {
    await pause(5000);
    return request(language, params, retries - 1);
  }
  if (body.error) throw new Error(`wikipedia: ${body.error.code ?? "error"} (${Object.keys(params).join(",")})`);
  return body;
}

/** Beginnings of words, so that inflected forms still match (« Наполеона » and « Наполеоном »). */
function stems(text: string): Set<string> {
  const words = text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
  return new Set(words.filter((w) => w.length > 3).map((w) => w.slice(0, 5)));
}

/** The passages of the articles found by `queries` that say most about them, in reading order. */
export async function findPassages(language: Language, queries: readonly string[]): Promise<SourcePassage[]> {
  const found = await Promise.all(
    queries.map(async (srsearch) =>
      searchSchema
        .parse(await api(language, { list: "search", srsearch, srlimit: "3" }))
        .query.search.map((result) => result.title),
    ),
  );
  // First result of each query, then the second ones: every query gets a say.
  const titles = [...new Set([0, 1, 2].flatMap((rank) => found.flatMap((list) => list[rank] ?? [])))].slice(0, LIMITS.articles);
  const articles = await Promise.all(
    titles.map(async (title) => {
      const { query } = extractSchema.parse(await api(language, { prop: "extracts", explaintext: "1", redirects: "1", titles: title }));
      const [page] = Object.values(query.pages);
      return { title: page?.title ?? title, extract: page?.extract ?? "" };
    }),
  );

  const wanted = stems(queries.join(" "));
  const candidates = articles.flatMap(({ title, extract }, article) =>
    extract
      .split(/\n+/)
      .map((text) => text.trim())
      .filter((text) => text.length >= LIMITS.minPassage && !text.startsWith("="))
      .map((text, position) => {
        const own = stems(text);
        const hits = [...wanted].filter((stem) => own.has(stem)).length;
        // The introduction sets the scene even when it repeats few of the words searched.
        return { title, text: text.slice(0, LIMITS.maxPassage), article, position, score: hits + (position < 2 ? 2 : 0) };
      }),
  );
  let chars = 0;
  return candidates
    .sort((a, b) => b.score - a.score)
    .slice(0, LIMITS.passages)
    .filter(({ text }) => (chars += text.length) <= LIMITS.chars)
    .sort((a, b) => a.article - b.article || a.position - b.position)
    .map(({ title, text }, index) => ({
      id: `S${index + 1}`,
      article: title,
      url: `https://${language}.wikipedia.org/wiki/${encodeURIComponent(title.replaceAll(" ", "_"))}`,
      text,
    }));
}

const flat = (text: string) => text.normalize("NFC").replace(/\u0301/g, "").replace(/[\s\u00a0]+/g, " ").trim().toLowerCase();

/** Whether `quote` is really written in the passage it claims to come from. */
export function isQuotedFrom(quote: string, passage: SourcePassage | undefined): boolean {
  return passage !== undefined && flat(quote).length >= 15 && flat(passage.text).includes(flat(quote));
}
