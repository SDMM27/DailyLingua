/**
 * Cutover rollback on a LOCAL database (§7 of the migration plan, step R2 of docs/refonte/specs/j8-bascule.md).
 *
 *   npm run migration:rollback -- --since AAAA-MM-JJ [--db-url postgresql://...] [--export productions.jsonl] [--apply]
 *
 * Runs scripts/migration-rollback.sql through psql: the reviews made in the new app since --since on cards
 * that came from the old app are replayed with the Leitner rules into public (vocabulary, grammar, alphabet
 * and correction cards; journal for words). Cards created in the new app are counted, productions are
 * counted and exported to --export (JSON lines) — the old app has nowhere to show them. Dry run by default:
 * one transaction, rolled back; `--apply` commits it. Exits with 1 when a check fails.
 *
 * Same guard as migration:rehearse: refuses any host that is not local and the libpq redirections. Running
 * it on the hosted project is a decision of the owner, never a side effect.
 */
import { spawnSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { checkLocalDatabaseUrl, formatRehearsalReport, parseRehearsalOutput } from "./migration-rehearse-lib.js";

const { values } = parseArgs({
  options: {
    since: { type: "string" },
    "db-url": { type: "string" },
    export: { type: "string" },
    apply: { type: "boolean", default: false },
    report: { type: "string" },
    help: { type: "boolean", default: false },
  },
});
const usage =
  "npm run migration:rollback -- --since AAAA-MM-JJ [--db-url postgresql://...] [--export fichier.jsonl] [--apply] [--report fichier.md]";
if (values.help) {
  console.log(usage);
  process.exit(0);
}
if (!values.since || !/^\d{4}-\d{2}-\d{2}$/.test(values.since) || Number.isNaN(Date.parse(values.since))) {
  console.error(`--since AAAA-MM-JJ est requis (jour de la bascule).\n${usage}`);
  process.exit(1);
}

const url = values["db-url"] ?? process.env.DATABASE_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const refusal = checkLocalDatabaseUrl(url, process.env);
if (refusal) {
  console.error(`Refus : ${refusal}`);
  process.exit(1);
}

const sql = fileURLToPath(new URL("./migration-rollback.sql", import.meta.url));
const args = ["-X", "-v", `apply=${values.apply ? 1 : 0}`, "-v", `since=${values.since}`];
// psql takes the file name as is: forward slashes, no spaces (psql would split it).
if (values.export) {
  const file = resolve(values.export).replaceAll("\\", "/");
  if (/\s/.test(file)) {
    console.error("Le chemin d'export ne doit pas contenir d'espace.");
    process.exit(1);
  }
  args.push("-v", `export=${file}`);
}
const run = spawnSync("psql", [...args, "-d", url, "-f", sql], { encoding: "utf8" });
if (run.error || run.status !== 0) {
  console.error("psql a échoué :", run.error?.message ?? run.stderr.trim());
  process.exit(1);
}

const checks = parseRehearsalOutput(run.stdout);
const report = formatRehearsalReport(checks, {
  apply: values.apply,
  host: new URL(url).host,
  at: new Date(),
  title: `Retour arrière depuis le ${values.since}`,
});
console.log(report);
if (values.report) writeFileSync(values.report, report);
process.exit(checks.length > 0 && checks.every((check) => check.ok) ? 0 : 1);
