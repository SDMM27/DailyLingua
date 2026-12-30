import type { Language } from "@/lib/schemas/common";
import type { UnitItem } from "@/lib/schemas/unit";

/** The very first exercise, on the public page: someone speaks at a café counter, the visitor orders. */
export interface FirstPhrase {
  language: Language;
  line: { text: string; translation: string; audio: string | null };
  item: Extract<UnitItem, { kind: "order" }>;
  /** Recording of the sentence just built, when there is one. */
  answerAudio: string | null;
}

const PROMPT = { fr: "Commande poliment un café et un croissant", en: "Politely order a coffee and a croissant" };

const PHRASES: readonly FirstPhrase[] = [
  {
    language: "it",
    line: { text: "Buongiorno! Cosa prende?", translation: "Bonjour ! Qu’est-ce que vous prenez ?", audio: "/unit-audio/it/it-a1-02-cafe/d1.mp3" },
    item: {
      id: "first-it",
      kind: "order",
      prompt: PROMPT,
      tokens: ["per", "cornetto", "Un", "e", "favore", "caffè", "un"],
      distractors: ["tè"],
      answer: "Un caffè e un cornetto, per favore.",
      accept: ["Un cornetto e un caffè, per favore.", "Per favore, un caffè e un cornetto.", "Per favore, un cornetto e un caffè."],
      explain: { fr: "« Cornetto » : le croissant des bars italiens.", en: "Cornetto: the croissant of Italian bars." },
    },
    answerAudio: "/unit-audio/it/it-a1-02-cafe/d2.mp3",
  },
  {
    language: "es",
    line: { text: "¡Buenos días! ¿Qué le pongo?", translation: "Bonjour ! Qu’est-ce que je vous sers ?", audio: null },
    item: {
      id: "first-es",
      kind: "order",
      prompt: PROMPT,
      tokens: ["por", "cruasán", "Un", "y", "favor", "café", "un"],
      distractors: ["té"],
      answer: "Un café y un cruasán, por favor.",
      accept: ["Un cruasán y un café, por favor.", "Por favor, un café y un cruasán.", "Por favor, un cruasán y un café."],
      explain: { fr: "« Por favor » : s’il vous plaît.", en: "Por favor: please." },
    },
    answerAudio: null,
  },
  {
    language: "en",
    line: { text: "Good morning! What can I get you?", translation: "Bonjour ! Qu’est-ce que je vous sers ?", audio: null },
    item: {
      id: "first-en",
      kind: "order",
      prompt: PROMPT,
      tokens: ["croissant", "please", "A", "and", "coffee", "a"],
      distractors: ["tea"],
      answer: "A coffee and a croissant, please.",
      accept: ["A croissant and a coffee, please.", "Please, a coffee and a croissant.", "Please, a croissant and a coffee."],
      explain: { fr: "« Please » se place à la fin : s’il vous plaît.", en: "Please comes at the end." },
    },
    answerAudio: null,
  },
  {
    language: "de",
    line: { text: "Guten Morgen! Was darf es sein?", translation: "Bonjour ! Qu’est-ce que ce sera ?", audio: null },
    item: {
      id: "first-de",
      kind: "order",
      prompt: PROMPT,
      tokens: ["bitte", "Croissant", "Einen", "und", "Kaffee", "ein"],
      distractors: ["Tee"],
      answer: "Einen Kaffee und ein Croissant, bitte.",
      accept: ["Ein Croissant und einen Kaffee, bitte.", "Bitte einen Kaffee und ein Croissant.", "Bitte ein Croissant und einen Kaffee."],
      explain: { fr: "« Bitte » : s’il vous plaît.", en: "Bitte: please." },
    },
    answerAudio: null,
  },
  {
    language: "ru",
    line: {
      text: "Вот, пожа́луйста. Что бу́дете пить?",
      translation: "Voilà. Qu’est-ce que vous prenez à boire ?",
      audio: "/unit-audio/ru/ru-a1-02-cafe/d2.mp3",
    },
    item: {
      id: "first-ru",
      kind: "order",
      prompt: { fr: "Demande un café : « Možno kofe, požalujsta? »", en: "Ask for a coffee: \"Možno kofe, požalujsta?\"" },
      tokens: ["пожа́луйста", "Мо́жно", "ко́фе"],
      distractors: ["вот"],
      answer: "Можно кофе, пожалуйста?",
      accept: ["Можно, пожалуйста, кофе?", "Пожалуйста, можно кофе?"],
      explain: { fr: "« Мо́жно » (možno) ouvre la demande : je peux avoir… ?", en: "Мо́жно opens the request: can I have…?" },
    },
    answerAudio: null,
  },
];

/** Languages with their own first phrase, in the order shown. */
export const FIRST_PHRASE_LANGUAGES: readonly Language[] = PHRASES.map((phrase) => phrase.language);

/** The recordings the public page plays: they must load without an account (`src/proxy.ts`). */
export const FIRST_PHRASE_AUDIO: readonly string[] = PHRASES.flatMap((phrase) => [phrase.line.audio, phrase.answerAudio]).filter(
  (path) => path !== null,
);

/** The first phrase in this language, or the Italian one when the language has none yet. */
export function firstPhrase(language: Language): FirstPhrase {
  return PHRASES.find((phrase) => phrase.language === language) ?? PHRASES[0]!;
}
