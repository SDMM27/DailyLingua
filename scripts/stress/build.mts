/**
 * Builds the stress dictionaries of the app (src/lib/stress/data/<code>.json). Run by hand, never
 * at build time or in CI; the output is committed. Download first, in one folder:
 *
 * - nouns.csv, verbs.csv, adjectives.csv, others.csv from
 *   https://github.com/Badestrand/russian-dictionary (OpenRussian.org)
 * - ru.jsonl.gz: https://kaikki.org/dictionary/Russian/kaikki.org-dictionary-Russian.jsonl.gz
 * - uk.jsonl.gz: https://kaikki.org/dictionary/Ukrainian/kaikki.org-dictionary-Ukrainian.jsonl.gz
 *   (English Wiktionary, extracted by Wiktextract)
 *
 *     npx tsx scripts/stress/build.mts <folder>
 *
 * Every inflected form with exactly one stress mark is kept, with all the stresses found for that
 * spelling. Russian merges two sources on purpose: each has mistakes and gaps (OpenRussian lacks
 * "в связи́"), and a word they disagree on has two stresses, so the app shows none. The line format is described in src/lib/stress/index.ts. Licence of the output:
 * CC BY-SA 4.0, see src/lib/stress/data/LICENSE.
 */
import { createReadStream, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { createInterface } from "node:readline";
import { brotliCompressSync, constants, createGunzip } from "node:zlib";
import { STRESS_MARK } from "../../src/lib/domain/stress";

const VOWELS = new Set([..."аеёиоуыэюяєії"]);
const WORD = /^[а-яёєіїґ']+$/;
type Forms = Map<string, Set<number>>;

/** `form` may hold several words; its stress is written with STRESS_MARK. */
function add(forms: Forms, form: string): void {
  for (const raw of form.normalize("NFC").toLowerCase().replace(/[’ʼ]/g, "'").split(/[\s,;/-]+/)) {
    const word = raw.replace(/^\*|\*$/g, "");
    const parts = word.split(STRESS_MARK);
    const bare = parts.join("");
    if (parts.length > 2 || !WORD.test(bare)) continue;
    if ([...bare].filter((char) => VOWELS.has(char)).length < 2) continue;
    const at = parts.length === 2 ? parts[0].length - 1 : bare.indexOf("ё");
    if (at < 0 || !VOWELS.has(bare[at])) continue;
    forms.set(bare, (forms.get(bare) ?? new Set()).add(at));
  }
}

function addOpenRussian(forms: Forms, folder: string): void {
  const ignored = /^(bare|translations_.*|gender|partner|animate|indeclinable|sg_only|pl_only|aspect)$/;
  for (const file of ["nouns", "verbs", "adjectives", "others"]) {
    const [header, ...rows] = readFileSync(join(folder, `${file}.csv`), "utf8").split(/\r?\n/);
    const columns = header.split("\t");
    for (const row of rows) {
      row.split("\t").forEach((cell, i) => {
        if (columns[i] && !ignored.test(columns[i])) add(forms, cell.replaceAll("'", STRESS_MARK));
      });
    }
  }
}

async function addWiktionary(forms: Forms, file: string): Promise<void> {
  const lines = createInterface({ input: createReadStream(file).pipe(createGunzip()) });
  for await (const line of lines) {
    if (!line) continue;
    const entry = JSON.parse(line) as { forms?: { form: string }[] };
    for (const { form } of entry.forms ?? []) add(forms, form);
  }
}

function write(code: string, forms: Forms): void {
  let previous = "";
  let text = "";
  for (const word of [...forms.keys()].sort()) {
    let shared = 0;
    while (shared < 9 && shared < word.length && word[shared] === previous[shared]) shared++;
    text += `${shared}${word.slice(shared)}${[...forms.get(word)!].sort((a, b) => a - b).join("|")}\n`;
    previous = word;
  }
  const data = brotliCompressSync(text, { params: { [constants.BROTLI_PARAM_QUALITY]: 9 } }).toString("base64");
  writeFileSync(join(import.meta.dirname, "../../src/lib/stress/data", `${code}.json`), `${JSON.stringify({ data })}\n`);
  console.log(`${code}: ${forms.size} forms, ${Math.round(data.length / 1024)} KB`);
}

const folder = process.argv[2];
if (!folder) throw new Error("usage: tsx scripts/stress/build.mts <folder>");
const ru: Forms = new Map();
const uk: Forms = new Map();
addOpenRussian(ru, folder);
await Promise.all([addWiktionary(ru, join(folder, "ru.jsonl.gz")), addWiktionary(uk, join(folder, "uk.jsonl.gz"))]);
write("ru", ru);
write("uk", uk);
