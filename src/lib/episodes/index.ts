import type { SituationUnit } from "@/lib/schemas/unit";
import { cafe, ouEst, saluer } from "./it";

/**
 * A played episode: the first lesson of a beginner unit told as a scene, where Leo reacts to each answer. It holds no
 * text in the language besides the wrong replies: everything heard is a recorded clip of its unit (`d1`, `k2`, `c3`).
 */
export type Arrow = "left" | "ahead" | "right";

interface BeatBase {
  /** The instruction, in French. */
  ask: string;
  /** What the character says of the right answer, in French. */
  good: string;
  /** Who stands with Leo on the street, when it is not only his partner. */
  cast?: Cast[];
}

export interface ChoiceBeat extends BeatBase {
  kind: "choice";
  /** Heard before answering; null when the learner speaks first. */
  hear: string | null;
  /** The language of the options: French for the meaning, `unit` for a reply. */
  options: { text: string; arrow?: Arrow; /** What happens when it is chosen; absent on the right one. */ bad?: string }[];
  in: "fr" | "unit";
  /** Heard once the reply is right. */
  reply?: string;
}

export interface BuildBeat extends BeatBase {
  kind: "build";
  /** The clip whose text is rebuilt. */
  clip: string;
  tokens: string[];
  distractors: string[];
}

export interface PairsBeat extends BeatBase {
  kind: "pairs";
  /** Key phrases of the unit. */
  clips: string[];
}

/** Said aloud by the learner; nothing is recorded or graded. */
export interface SayBeat extends BeatBase {
  kind: "say";
  clip: string;
}

export type Beat = ChoiceBeat | BuildBeat | PairsBeat | SayBeat;
export type Cast = "leo" | "giulia" | "anna" | "sara" | "signora";

export interface Episode {
  unitId: string;
  title: string;
  /** The situation, in two sentences: why Leo needs the learner. */
  hook: string;
  /** Who faces Leo. */
  partner: { who: Cast; name: string };
  place: { kind: "street"; signs: string[] } | { kind: "cafe" };
  beats: Beat[];
  /** The last picture. */
  ending: string;
  /** What comes next in the story. */
  next: string;
}

const EPISODES: readonly Episode[] = [saluer, cafe, ouEst];

export function episodeFor(unitId: string): Episode | null {
  return EPISODES.find((episode) => episode.unitId === unitId) ?? null;
}

/** French punctuation never starts a line on its own: its spaces do not break. */
export const unbroken = (text: string) => text.replace(/ (?=[?!:;»])/g, "\u00a0").replace(/« /g, "«\u00a0");

export interface Clip {
  text: string;
  translation: string;
  audio: string | null;
}

/** A recorded sentence of the unit, by its id. */
export function clipOf(unit: SituationUnit, id: string): Clip {
  const clip = [...unit.dialogue.lines, ...unit.keyPhrases, ...unit.conversation.turns].find((entry) => entry.id === id);
  if (!clip) throw new Error(`Unknown clip ${id} in ${unit.id}`);
  return { text: clip.text, translation: unbroken(clip.translation.fr), audio: clip.audio };
}
