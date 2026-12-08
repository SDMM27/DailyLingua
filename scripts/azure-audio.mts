/**
 * Synthesises learning audio with the native neural voices of Azure Speech, on the author's machine only (never
 * in CI). Port of the rewrite's `units:audio` (commit 146b60d), plus the pinyin clips.
 *
 *   npm run audio:pinyin [-- --force]
 *     Every syllable and word of the pinyin courses (src/lib/pinyin) to public/pinyin-audio/<lang>/<clip>.mp3.
 *     A syllable is read from its carrier character with its tone forced by an SSML phoneme (`sapi`: « ma 3 »),
 *     so a polyphone or a single syllable always gets the wanted tone; a word is read naturally.
 *   npm run audio:units [-- --unit <unitId>] [--force]
 *     Every dialogue line, the whole dialogue, every key phrase, conversation turn and `listen_mcq` item of the
 *     units (src/lib/units) to public/unit-audio/<lang>/<unitId>/<id>.mp3, then records the path in the unit's
 *     source where the field is still `audio: null`.
 *
 * Files are written when missing (or always with --force). Setup: AZURE_SPEECH_KEY and AZURE_SPEECH_REGION in
 * the environment (`.env.local`, never committed; the free F0 tier is enough); ffmpeg in the PATH.
 */
import { execFile } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { promisify } from "node:util";
import { pinyinClips, pinyinAudioPath } from "../src/lib/domain/pinyin";
import { PINYIN_COURSES } from "../src/lib/pinyin";
import { getUnit, unitsFor } from "../src/lib/units";
import { LANGUAGE_CODES } from "../src/lib/domain/languages";
import type { SituationUnit } from "../src/lib/schemas/unit";

const run = promisify(execFile);
const ROOT = resolve(import.meta.dirname, "..");
const PUBLIC = join(ROOT, "public");
const UNIT_SOURCES = join(ROOT, "src/lib/units");
const AZURE_KEY = process.env.AZURE_SPEECH_KEY ?? "";
const AZURE_REGION = process.env.AZURE_SPEECH_REGION ?? "";
/** Voices whose output was checked by ear or by pitch (`docs/plans/parcours-complet.md`). */
const CLEARED_VOICES = [
  "ru-RU-SvetlanaNeural",
  "ru-RU-DmitryNeural",
  "ru-RU-Lev:MAI-Voice-2",
  "it-IT-ElsaNeural",
  "it-IT-DiegoNeural",
  "zh-CN-XiaoxiaoNeural",
  "zh-CN-YunxiNeural",
];
const LINE_GAP = 0.5;
const TAIL = 0.2;

const [mode, ...args] = process.argv.slice(2);
const force = args.includes("--force");
const only = args.includes("--unit") ? args[args.indexOf("--unit") + 1] : null;

function fail(message: string): never {
  console.error(`✗ ${message}`);
  process.exit(1);
}

if (mode !== "pinyin" && mode !== "units") fail("usage : azure-audio.mts pinyin|units [--unit <id>] [--force]");
if (!AZURE_KEY || !AZURE_REGION) fail("AZURE_SPEECH_KEY et AZURE_SPEECH_REGION doivent être définis (voir l’en-tête du script)");

const escapeXml = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");
const speak = (text: string) => text.normalize("NFD").replace(/́/g, "").normalize("NFC");

/** One clip as a WAV file. `body` is SSML content inside the voice element (already escaped). */
async function synthesise(voice: string, body: string, wav: string): Promise<void> {
  if (!CLEARED_VOICES.includes(voice)) fail(`voix « ${voice} » non autorisée`);
  const locale = voice.split("-").slice(0, 2).join("-");
  const ssml = `<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="${locale}"><voice name="${escapeXml(voice)}">${body}</voice></speak>`;
  for (let attempt = 1; ; attempt++) {
    const response = await fetch(`https://${AZURE_REGION}.tts.speech.microsoft.com/cognitiveservices/v1`, {
      method: "POST",
      headers: {
        "Ocp-Apim-Subscription-Key": AZURE_KEY,
        "Content-Type": "application/ssml+xml",
        "X-Microsoft-OutputFormat": "riff-24khz-16bit-mono-pcm",
        "User-Agent": "dailylingua-audio",
      },
      body: ssml,
    });
    const audio = Buffer.from(await response.arrayBuffer());
    if (response.ok && audio.length > 1000) {
      writeFileSync(wav, audio);
      return;
    }
    // The free tier limits the request rate: wait and retry a few times.
    if (attempt >= 5) fail(`Azure Speech a refusé ${wav} (${response.status}, ${audio.length} octets)`);
    await new Promise((done) => setTimeout(done, 2000 * attempt));
  }
}

async function toMp3(inputs: string[], target: string): Promise<void> {
  mkdirSync(dirname(target), { recursive: true });
  // Azure pads short utterances with silence: trim both ends, then keep a short tail (a longer gap between lines).
  const trim = "silenceremove=start_periods=1:start_threshold=-45dB,areverse,silenceremove=start_periods=1:start_threshold=-45dB,areverse";
  const tail = inputs.length === 1 ? TAIL : LINE_GAP;
  const filter = `${inputs.map((_, i) => `[${i}:a]${trim},apad=pad_dur=${tail}[a${i}]`).join(";")};${inputs.map((_, i) => `[a${i}]`).join("")}concat=n=${inputs.length}:v=0:a=1[out]`;
  await run("ffmpeg", ["-y", "-loglevel", "error", ...inputs.flatMap((file) => ["-i", file]), "-filter_complex", filter, "-map", "[out]", "-ac", "1", "-ar", "22050", "-codec:a", "libmp3lame", "-b:a", "64k", target]);
}

const work = join(tmpdir(), `azure-audio-${process.pid}`);
mkdirSync(work, { recursive: true });

if (mode === "pinyin") {
  for (const course of Object.values(PINYIN_COURSES)) {
    let made = 0;
    for (const clip of pinyinClips(course)) {
      const target = join(PUBLIC, pinyinAudioPath(course.language, clip.clip));
      if (!force && existsSync(target)) continue;
      const body = clip.forcedTone
        ? `<phoneme alphabet="sapi" ph="${escapeXml(clip.forcedTone.base.replaceAll("ü", "v"))} ${clip.forcedTone.tone}">${escapeXml(clip.text)}</phoneme>`
        : escapeXml(clip.text);
      const wav = join(work, `${clip.clip}.wav`);
      await synthesise(course.voice, body, wav);
      await toMp3([wav], target);
      made++;
    }
    console.log(`✓ pinyin ${course.language} : ${made} fichier(s) générés`);
  }
} else {
  const units = LANGUAGE_CODES.flatMap((language) => unitsFor(language)).filter((u): u is SituationUnit => u.kind === "situation");
  const selected = only ? [getUnit(only)].filter((u): u is SituationUnit => u?.kind === "situation") : units;
  if (selected.length === 0) fail(only ? `unité inconnue ou bilan : ${only}` : "aucune unité");
  for (const unit of selected) await unitAudio(unit);
}
rmSync(work, { recursive: true, force: true });

interface Clip {
  id: string;
  text: string;
  voice: string;
  path: string;
  parts?: Clip[];
}

function clipsOf(unit: SituationUnit): Clip[] {
  const voiceOf = new Map(unit.dialogue.speakers.map((speaker) => [speaker.id, speaker.voice]));
  const firstVoice = unit.dialogue.speakers[0]!.voice;
  const pathOf = (id: string) => `/unit-audio/${unit.language}/${unit.id}/${id}.mp3`;
  const lines: Clip[] = unit.dialogue.lines.map((line) => ({ id: line.id, text: line.text, voice: voiceOf.get(line.speaker) ?? firstVoice, path: line.audio ?? pathOf(line.id) }));
  const lineVoice = new Map(lines.map((clip) => [clip.id, clip.voice]));
  return [
    ...lines,
    { id: "dialogue", text: "", voice: firstVoice, path: unit.dialogue.audio ?? pathOf("dialogue"), parts: lines },
    ...unit.keyPhrases.map((phrase) => ({ id: phrase.id, text: phrase.text, voice: (phrase.lineId && lineVoice.get(phrase.lineId)) || firstVoice, path: phrase.audio ?? pathOf(phrase.id) })),
    ...unit.conversation.turns.map((turn) => ({ id: turn.id, text: turn.text, voice: voiceOf.get(turn.speaker) ?? firstVoice, path: turn.audio ?? pathOf(turn.id) })),
    ...unit.items.flatMap((item) => (item.kind === "listen_mcq" ? [{ id: item.id, text: item.audioText, voice: firstVoice, path: item.audio }] : [])),
  ];
}

/** Records `path` where the element's `audio` is still null; the dialogue's own field is the one at 4 spaces. */
function recordPath(source: string, clip: Clip): string {
  if (clip.id === "dialogue") return source.replace(/^ {4}audio: null,$/m, `    audio: "${clip.path}",`);
  const start = source.search(new RegExp(`(?<![A-Za-z])id: "${clip.id}"`));
  if (start < 0) return source;
  const rest = source.slice(start + 1);
  const end = rest.search(/(?<![A-Za-z])id: "/);
  const scope = end < 0 ? rest : rest.slice(0, end);
  const at = scope.indexOf("audio: null");
  if (at < 0) return source;
  const index = start + 1 + at;
  return `${source.slice(0, index)}audio: "${clip.path}"${source.slice(index + "audio: null".length)}`;
}

function sourceFileOf(unit: SituationUnit): string {
  const folder = join(UNIT_SOURCES, unit.language);
  const found = readdirSync(folder)
    .filter((name) => name.endsWith(".ts"))
    .map((name) => join(folder, name))
    .filter((file) => readFileSync(file, "utf8").includes(`id: "${unit.id}"`));
  if (found.length !== 1) fail(`un seul fichier doit déclarer ${unit.id} dans ${folder} (trouvés : ${found.length})`);
  return found[0]!;
}

async function unitAudio(unit: SituationUnit): Promise<void> {
  const sourceFile = sourceFileOf(unit);
  let source = readFileSync(sourceFile, "utf8");
  const before = source;
  let made = 0;
  const wavs = new Map<string, string>();
  const wavOf = async (clip: Clip) => {
    const known = wavs.get(clip.id);
    if (known) return known;
    const wav = join(work, `${unit.id}-${clip.id}.wav`);
    await synthesise(clip.voice, escapeXml(speak(clip.text)), wav);
    wavs.set(clip.id, wav);
    return wav;
  };
  for (const clip of clipsOf(unit)) {
    const target = join(PUBLIC, clip.path);
    if (force || !existsSync(target)) {
      const inputs = clip.parts ? await Promise.all(clip.parts.map(wavOf)) : [await wavOf(clip)];
      await toMp3(inputs, target);
      made++;
    }
    source = recordPath(source, clip);
  }
  if (source !== before) writeFileSync(sourceFile, source, "utf8");
  console.log(`✓ ${unit.id} : ${made} fichier(s) générés${source !== before ? ", chemins enregistrés" : ""}`);
}
