/**
 * Generates a beginner unit with Claude Haiku 5.5 through the Message Batches API (authoring method B of
 * `docs/plans/parcours-complet.md` §3.3). One request: the shared spec (`src/lib/units/<lang>/SPEC.md`), the unit
 * schema and an exemplar unit written by hand; the answer is a TypeScript file written to `--out`, then checked
 * against the schema. Tokens and cost are printed and appended to `docs/plans/unit-generation-log.jsonl`.
 *
 *   npm run units:generate -- --lang zh --unit zh-a1-02-cafe --exemplar src/lib/units/zh/01-saluer.ts --out src/lib/units/zh/02-cafe.ts
 *   npm run units:generate -- --resume <batch id> --lang zh --unit … --out …   (fetch the results of a batch)
 *
 * Needs ANTHROPIC_API_KEY (or ANTHROPIC_API_KEY_FALLBACK, tried when the first is refused). The batch runs at half price; it usually ends within
 * minutes, the script polls every 30 seconds.
 */
import Anthropic from "@anthropic-ai/sdk";
import { appendFileSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { parseArgs } from "node:util";

const MODEL = "claude-haiku-5-5";
/** "high" spent the whole 32k budget thinking on the first try (2026-12-08): medium leaves room for the file. */
const EFFORT = "medium";
/** USD per million tokens, Batch API (half the standard $0.10 / $0.50), and the rate used to report euros. */
const PRICE = { input: 0.05, output: 0.25 };
const USD_TO_EUR = 0.92;

const ROOT = resolve(import.meta.dirname, "..");
const { values } = parseArgs({
  options: {
    lang: { type: "string" },
    unit: { type: "string" },
    exemplar: { type: "string" },
    out: { type: "string" },
    resume: { type: "string" },
  },
});
const { lang, unit, exemplar, out } = values;
if (!lang || !unit || !out || (!exemplar && !values.resume)) {
  console.error("usage : --lang <code> --unit <id> --exemplar <fichier> --out <fichier> [--resume <batch id>]");
  process.exit(1);
}

// Same order as the app (`src/lib/generation/anthropic-client.ts`): the primary key, then the fallback one when it is refused.
let client = new Anthropic();
async function withKeyFallback<T>(call: () => Promise<T>): Promise<T> {
  try {
    return await call();
  } catch (error) {
    const fallback = process.env.ANTHROPIC_API_KEY_FALLBACK;
    if (!(error instanceof Anthropic.AuthenticationError) || !fallback) throw error;
    console.log("Clé principale refusée : clé de secours.");
    client = new Anthropic({ apiKey: fallback });
    return call();
  }
}

function prompt(): { system: string; user: string } {
  const spec = readFileSync(join(ROOT, `src/lib/units/${lang}/SPEC.md`), "utf8");
  const schema = readFileSync(join(ROOT, "src/lib/schemas/unit.ts"), "utf8");
  const example = readFileSync(join(ROOT, exemplar!), "utf8");
  const system = [
    "You write beginner language-learning units for Daily Lingua, an app for French speakers.",
    "You are an expert teacher of the target language and a native speaker of it. Accuracy of the language, tones and pinyin matters more than anything.",
    "Answer with exactly one TypeScript file in a single ```ts code block, nothing else.",
  ].join("\n");
  const user = [
    `Write the unit \`${unit}\` described in the spec below.`,
    "Follow the spec, the schema and the exemplar's structure exactly (same imports, same field order, `satisfies UnitSource`).",
    "Export the object as a const named after the unit, like the exemplar (zhA102Cafe for zh-a1-02-cafe).",
    "",
    "<spec>",
    spec,
    "</spec>",
    "",
    "<schema file=\"src/lib/schemas/unit.ts\">",
    schema,
    "</schema>",
    "",
    `<exemplar file="${exemplar}">`,
    example,
    "</exemplar>",
  ].join("\n");
  return { system, user };
}

async function waitFor(id: string) {
  for (;;) {
    const batch = await client.messages.batches.retrieve(id);
    if (batch.processing_status === "ended") return batch;
    console.log(`… lot ${id} : ${batch.processing_status}`);
    await new Promise((done) => setTimeout(done, 30_000));
  }
}

let batchId = values.resume;
if (!batchId) {
  const { system, user } = prompt();
  const batch = await withKeyFallback(() => client.messages.batches.create({
    requests: [
      {
        custom_id: unit,
        params: { model: MODEL, max_tokens: 64000, system, messages: [{ role: "user", content: user }], output_config: { effort: EFFORT } },
      },
    ],
  }));
  batchId = batch.id;
  console.log(`Lot créé : ${batchId}`);
}

await withKeyFallback(() => waitFor(batchId!));
for await (const result of await client.messages.batches.results(batchId)) {
  if (result.custom_id !== unit) continue;
  if (result.result.type !== "succeeded") {
    console.error(`✗ ${unit} : ${result.result.type}`);
    process.exit(1);
  }
  const message = result.result.message;
  const text = message.content.flatMap((block) => (block.type === "text" ? [block.text] : [])).join("");
  const code = /```(?:ts|typescript)\n([\s\S]*?)```/.exec(text)?.[1];
  // Every attempt is logged, failed ones included: they are part of the method's cost.
  const { input_tokens: input, output_tokens: output } = message.usage;
  const usd = (input * PRICE.input + output * PRICE.output) / 1_000_000;
  const entry = { date: new Date().toISOString(), unit, model: MODEL, batch: batchId, inputTokens: input, outputTokens: output, usd: Number(usd.toFixed(5)), eur: Number((usd * USD_TO_EUR).toFixed(5)), stopReason: message.stop_reason, ok: Boolean(code) };
  appendFileSync(join(ROOT, "docs/plans/unit-generation-log.jsonl"), `${JSON.stringify(entry)}\n`, "utf8");
  if (!code) {
    console.error(`✗ pas de bloc de code (stop_reason ${message.stop_reason}, ${output} tokens en sortie)`);
    writeFileSync(join(ROOT, `${out}.raw.txt`), text, "utf8");
    process.exit(1);
  }
  writeFileSync(join(ROOT, out), code, "utf8");
  console.log(`✓ ${out} écrit — ${input} tokens en entrée, ${output} en sortie, ${entry.eur} €`);
}
