import type { DayPart } from "./dates";
/**
 * Supported study languages. Adding a language = adding an entry here, inserting its code in
 * `public.languages` (one-line migration) and giving it at least one source in
 * `src/lib/content/catalog.ts` (a test enforces it). Nothing else in the app hard-codes languages.
 */
export const ACCENTS = [
  "indigo",
  "terracotta",
  "olive",
  "plum",
  "teal",
  "ochre",
  "berry",
  "azure",
  "fern",
  "graphite",
] as const;
export type Accent = (typeof ACCENTS)[number];

export interface LanguageInfo {
  /** ISO 639-1 code, also used as the HTML `lang` attribute. */
  code: string;
  nameFr: string;
  nativeName: string;
  /** Greeting for each part of the day (`dayPart`). */
  greetings: Record<DayPart, string>;
  /** Writing direction, for the HTML `dir` attribute of text in this language. */
  dir: "ltr" | "rtl";
  /**
   * Each character carries much more text (Chinese, Japanese, Korean): character limits on
   * quoted text, such as teasers, are lower so they stay as short as in other languages.
   */
  denseScript?: boolean;
  /**
   * Stress is not written in everyday text and is not predictable (Russian, Ukrainian): the
   * dictionary form of generated expressions carries a combining acute accent (see `stress.ts`).
   */
  markStress?: boolean;
  /** Words are not separated by spaces (Chinese, Japanese): typed answers are compared without spaces. */
  unspaced?: boolean;
  /**
   * Short vowels and other marks are optional in everyday text (Arabic harakat): typed answers are
   * compared without them.
   */
  optionalVowelMarks?: boolean;
  /**
   * Common nouns are capitalised (German): a capital in mid-sentence does not mark a proper name,
   * so the word-frequency measure keeps those words.
   */
  capitalizedCommonNouns?: boolean;
  /**
   * Only voices of these regions read the language aloud, when a region of the same code speaks
   * another variety (a "zh-HK" voice speaks Cantonese, not Mandarin). Absent: any region.
   */
  speechRegions?: readonly string[];
  /** Name of the street that draws the beginner path (« Chemin »), in the language. Absent: a generic title. */
  street?: string;
  /** Azure neural voice that reads its words aloud (`src/lib/speech/azure.ts`). */
  voice: string;
  /**
   * Colour of the language in the UI. There are fewer accents than languages: the languages
   * people are most likely to study together get distinct accents.
   */
  accent: Accent;
}

export const LANGUAGE_REGISTRY = {
  ru: { code: "ru", nameFr: "Russe", nativeName: "Русский", greetings: { morning: "Доброе утро", afternoon: "Добрый день", evening: "Добрый вечер" }, dir: "ltr", street: "Улица Арбат", markStress: true, voice: "ru-RU-SvetlanaNeural", accent: "indigo" },
  it: { code: "it", nameFr: "Italien", nativeName: "Italiano", greetings: { morning: "Buongiorno", afternoon: "Buon pomeriggio", evening: "Buonasera" }, dir: "ltr", street: "Via Roma", voice: "it-IT-ElsaNeural", accent: "terracotta" },
  es: { code: "es", nameFr: "Espagnol", nativeName: "Español", greetings: { morning: "Buenos días", afternoon: "Buenas tardes", evening: "Buenas noches" }, dir: "ltr", voice: "es-ES-ElviraNeural", accent: "ochre" },
  de: { code: "de", nameFr: "Allemand", nativeName: "Deutsch", greetings: { morning: "Guten Morgen", afternoon: "Guten Tag", evening: "Guten Abend" }, dir: "ltr", capitalizedCommonNouns: true, voice: "de-DE-KatjaNeural", accent: "teal" },
  en: { code: "en", nameFr: "Anglais", nativeName: "English", greetings: { morning: "Good morning", afternoon: "Good afternoon", evening: "Good evening" }, dir: "ltr", voice: "en-GB-SoniaNeural", accent: "plum" },
  pt: { code: "pt", nameFr: "Portugais", nativeName: "Português", greetings: { morning: "Bom dia", afternoon: "Boa tarde", evening: "Boa noite" }, dir: "ltr", voice: "pt-PT-RaquelNeural", accent: "olive" },
  nl: { code: "nl", nameFr: "Néerlandais", nativeName: "Nederlands", greetings: { morning: "Goedemorgen", afternoon: "Goedemiddag", evening: "Goedenavond" }, dir: "ltr", voice: "nl-NL-ColetteNeural", accent: "azure" },
  sv: { code: "sv", nameFr: "Suédois", nativeName: "Svenska", greetings: { morning: "God morgon", afternoon: "God eftermiddag", evening: "God kväll" }, dir: "ltr", voice: "sv-SE-SofieNeural", accent: "fern" },
  pl: { code: "pl", nameFr: "Polonais", nativeName: "Polski", greetings: { morning: "Dzień dobry", afternoon: "Dzień dobry", evening: "Dobry wieczór" }, dir: "ltr", voice: "pl-PL-ZofiaNeural", accent: "berry" },
  cs: { code: "cs", nameFr: "Tchèque", nativeName: "Čeština", greetings: { morning: "Dobré ráno", afternoon: "Dobré odpoledne", evening: "Dobrý večer" }, dir: "ltr", voice: "cs-CZ-VlastaNeural", accent: "graphite" },
  uk: { code: "uk", nameFr: "Ukrainien", nativeName: "Українська", greetings: { morning: "Доброго ранку", afternoon: "Добрий день", evening: "Добрий вечір" }, dir: "ltr", markStress: true, voice: "uk-UA-PolinaNeural", accent: "azure" },
  ro: { code: "ro", nameFr: "Roumain", nativeName: "Română", greetings: { morning: "Bună dimineața", afternoon: "Bună ziua", evening: "Bună seara" }, dir: "ltr", voice: "ro-RO-AlinaNeural", accent: "fern" },
  el: { code: "el", nameFr: "Grec", nativeName: "Ελληνικά", greetings: { morning: "Καλημέρα", afternoon: "Καλησπέρα", evening: "Καλησπέρα" }, dir: "ltr", voice: "el-GR-AthinaNeural", accent: "azure" },
  tr: { code: "tr", nameFr: "Turc", nativeName: "Türkçe", greetings: { morning: "Günaydın", afternoon: "İyi günler", evening: "İyi akşamlar" }, dir: "ltr", voice: "tr-TR-EmelNeural", accent: "berry" },
  ar: { code: "ar", nameFr: "Arabe", nativeName: "العربية", greetings: { morning: "صباح الخير", afternoon: "مساء الخير", evening: "مساء الخير" }, dir: "rtl", optionalVowelMarks: true, voice: "ar-SA-ZariyahNeural", accent: "fern" },
  zh: { code: "zh", nameFr: "Chinois (mandarin)", nativeName: "中文", greetings: { morning: "早上好", afternoon: "下午好", evening: "晚上好" }, dir: "ltr", street: "南京路", denseScript: true, unspaced: true, speechRegions: ["CN", "TW", "SG"], voice: "zh-CN-XiaoxiaoNeural", accent: "berry" },
  ja: { code: "ja", nameFr: "Japonais", nativeName: "日本語", greetings: { morning: "おはようございます", afternoon: "こんにちは", evening: "こんばんは" }, dir: "ltr", denseScript: true, unspaced: true, voice: "ja-JP-NanamiNeural", accent: "graphite" },
  ko: { code: "ko", nameFr: "Coréen", nativeName: "한국어", greetings: { morning: "좋은 아침이에요", afternoon: "안녕하세요", evening: "좋은 저녁이에요" }, dir: "ltr", denseScript: true, voice: "ko-KR-SunHiNeural", accent: "teal" },
  id: { code: "id", nameFr: "Indonésien", nativeName: "Bahasa Indonesia", greetings: { morning: "Selamat pagi", afternoon: "Selamat siang", evening: "Selamat malam" }, dir: "ltr", voice: "id-ID-GadisNeural", accent: "ochre" },
} as const satisfies Record<string, LanguageInfo>;

export type Language = keyof typeof LANGUAGE_REGISTRY;
export const LANGUAGE_CODES = Object.keys(LANGUAGE_REGISTRY) as [Language, ...Language[]];

export function languageInfo(code: Language): LanguageInfo {
  return LANGUAGE_REGISTRY[code];
}

/** The name of a language with its article, as in « le russe » or « l’italien » (the article elides before a vowel). */
export function nameWithArticle(code: Language): string {
  const name = languageInfo(code).nameFr.toLowerCase();
  return /^[aeiouyéè]/.test(name) ? `l’${name}` : `le ${name}`;
}
