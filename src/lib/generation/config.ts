export const DEFAULT_MISSION_MODEL = "claude-haiku-5-5";

/**
 * ANTHROPIC_API_KEY (primary) then ANTHROPIC_API_KEY_FALLBACK (optional, used when the primary is
 * refused): trimmed, blanks dropped, duplicates removed.
 */
export function readApiKeys(source: Record<string, string | undefined> = process.env): string[] {
  const keys = [source.ANTHROPIC_API_KEY, source.ANTHROPIC_API_KEY_FALLBACK]
    .map((key) => key?.trim() ?? "")
    .filter(Boolean);
  return [...new Set(keys)];
}

export type GenerationConfig = { provider: "claude"; apiKeys: string[]; model: string } | { provider: "template" };

/**
 * ANTHROPIC_API_KEY (and optional ANTHROPIC_API_KEY_FALLBACK), MISSION_GENERATOR ("claude" | "template") and MISSION_MODEL. Without an
 * explicit generator, Claude is used as soon as a key is set. Asking for Claude without a key, or
 * a wrong value, fails loudly rather than silently falling back to the template.
 */
export function readGenerationConfig(
  source: Record<string, string | undefined> = process.env,
): GenerationConfig {
  const apiKeys = readApiKeys(source);
  const requested = source.MISSION_GENERATOR?.trim() || (apiKeys.length ? "claude" : "template");
  if (requested === "template") return { provider: "template" };
  if (requested !== "claude") {
    throw new Error(`MISSION_GENERATOR invalide : « ${requested} » (valeurs : claude, template).`);
  }
  if (!apiKeys.length) {
    throw new Error("MISSION_GENERATOR=claude demande ANTHROPIC_API_KEY ou ANTHROPIC_API_KEY_FALLBACK (voir .env.example).");
  }
  return { provider: "claude", apiKeys, model: source.MISSION_MODEL?.trim() || DEFAULT_MISSION_MODEL };
}

export type WritingFeedbackConfig = { enabled: true; apiKeys: string[]; model: string } | { enabled: false };

/**
 * Review of written productions: on as soon as ANTHROPIC_API_KEY (or ANTHROPIC_API_KEY_FALLBACK) is set, unless
 * WRITING_FEEDBACK=off. WRITING_FEEDBACK_MODEL picks the model (default: the mission model).
 */
export function readWritingFeedbackConfig(
  source: Record<string, string | undefined> = process.env,
): WritingFeedbackConfig {
  const apiKeys = readApiKeys(source);
  const setting = source.WRITING_FEEDBACK?.trim() || "on";
  if (setting !== "on" && setting !== "off") {
    throw new Error(`WRITING_FEEDBACK invalide : « ${setting} » (valeurs : on, off).`);
  }
  if (setting === "off" || !apiKeys.length) return { enabled: false };
  return { enabled: true, apiKeys, model: source.WRITING_FEEDBACK_MODEL?.trim() || DEFAULT_MISSION_MODEL };
}

export type AssessmentGradingConfig = { enabled: true; apiKeys: string[]; model: string } | { enabled: false };

/**
 * Grading of the full skills assessment: on as soon as ANTHROPIC_API_KEY (or ANTHROPIC_API_KEY_FALLBACK) is set, unless
 * ASSESSMENT_GRADING=off. ASSESSMENT_GRADING_MODEL picks the model (default: the mission model).
 */
export function readAssessmentGradingConfig(
  source: Record<string, string | undefined> = process.env,
): AssessmentGradingConfig {
  const apiKeys = readApiKeys(source);
  const setting = source.ASSESSMENT_GRADING?.trim() || "on";
  if (setting !== "on" && setting !== "off") {
    throw new Error(`ASSESSMENT_GRADING invalide : « ${setting} » (valeurs : on, off).`);
  }
  if (setting === "off" || !apiKeys.length) return { enabled: false };
  return { enabled: true, apiKeys, model: source.ASSESSMENT_GRADING_MODEL?.trim() || DEFAULT_MISSION_MODEL };
}

/** Guest missions (all guests together) allowed per rolling 24 hours when GUEST_DAILY_MISSION_CAP is unset. */
export const DEFAULT_GUEST_DAILY_MISSION_CAP = 300;

/**
 * GUEST_DAILY_MISSION_CAP: how many missions all guests together may start per rolling 24 hours,
 * a ceiling on the model money that anonymous accounts can spend. "off" removes the cap; a wrong
 * value fails loudly. Returns null when there is no cap.
 */
export function readGuestDailyMissionCap(source: Record<string, string | undefined> = process.env): number | null {
  const raw = source.GUEST_DAILY_MISSION_CAP?.trim();
  if (!raw) return DEFAULT_GUEST_DAILY_MISSION_CAP;
  if (raw === "off") return null;
  if (!/^\d+$/.test(raw)) {
    throw new Error(`GUEST_DAILY_MISSION_CAP invalide : « ${raw} » (un entier positif ou « off »).`);
  }
  return Number(raw);
}

export type VocabularyTranslationConfig = { enabled: true; apiKeys: string[]; model: string } | { enabled: false };

/**
 * Automatic translation of the words a user imports: on as soon as ANTHROPIC_API_KEY (or ANTHROPIC_API_KEY_FALLBACK) is set, unless
 * VOCABULARY_TRANSLATION=off. VOCABULARY_TRANSLATION_MODEL picks the model (default: the mission model).
 */
export function readVocabularyTranslationConfig(
  source: Record<string, string | undefined> = process.env,
): VocabularyTranslationConfig {
  const apiKeys = readApiKeys(source);
  const setting = source.VOCABULARY_TRANSLATION?.trim() || "on";
  if (setting !== "on" && setting !== "off") {
    throw new Error(`VOCABULARY_TRANSLATION invalide : « ${setting} » (valeurs : on, off).`);
  }
  if (setting === "off" || !apiKeys.length) return { enabled: false };
  return { enabled: true, apiKeys, model: source.VOCABULARY_TRANSLATION_MODEL?.trim() || DEFAULT_MISSION_MODEL };
}

export type CustomLessonConfig =
  | { enabled: true; apiKeys: string[]; model: string; monthlyCap: number; youtubeKey: string | null }
  | { enabled: false };

/** Lessons on a chosen subject need a stronger model: the small one adds facts of its own (trial of 2026-12-30). */
export const DEFAULT_CUSTOM_LESSON_MODEL = "claude-sonnet-5-6";
const DEFAULT_CUSTOM_LESSON_CAP = 25;

/**
 * « Leçon sur mesure »: on as soon as ANTHROPIC_API_KEY is set, except on the production deployment,
 * where CUSTOM_LESSONS=on is needed while the feature is being tried. CUSTOM_LESSON_MONTHLY_CAP: lessons all
 * users together may create per calendar month. YOUTUBE_API_KEY (optional): without it, no video.
 */
export function readCustomLessonConfig(source: Record<string, string | undefined> = process.env): CustomLessonConfig {
  const apiKeys = readApiKeys(source);
  const setting = source.CUSTOM_LESSONS?.trim() || (source.VERCEL_ENV === "production" ? "off" : "on");
  if (setting !== "on" && setting !== "off") {
    throw new Error(`CUSTOM_LESSONS invalide : « ${setting} » (valeurs : on, off).`);
  }
  const monthlyCap = Number(source.CUSTOM_LESSON_MONTHLY_CAP?.trim() || DEFAULT_CUSTOM_LESSON_CAP);
  if (!Number.isInteger(monthlyCap) || monthlyCap < 0) {
    throw new Error("CUSTOM_LESSON_MONTHLY_CAP invalide : un nombre entier est attendu.");
  }
  if (setting === "off" || !apiKeys.length) return { enabled: false };
  return {
    enabled: true,
    apiKeys,
    model: source.CUSTOM_LESSON_MODEL?.trim() || DEFAULT_CUSTOM_LESSON_MODEL,
    monthlyCap,
    youtubeKey: source.YOUTUBE_API_KEY?.trim() || null,
  };
}

export type ContentTopicsConfig = { enabled: true; apiKeys: string[]; model: string } | { enabled: false };

/**
 * Classification of the contents by domain at ingestion: on as soon as ANTHROPIC_API_KEY (or
 * ANTHROPIC_API_KEY_FALLBACK) is set, unless CONTENT_TOPICS=off. CONTENT_TOPICS_MODEL picks the model
 * (default: the mission model).
 */
export function readContentTopicsConfig(
  source: Record<string, string | undefined> = process.env,
): ContentTopicsConfig {
  const apiKeys = readApiKeys(source);
  const setting = source.CONTENT_TOPICS?.trim() || "on";
  if (setting !== "on" && setting !== "off") {
    throw new Error(`CONTENT_TOPICS invalide : « ${setting} » (valeurs : on, off).`);
  }
  if (setting === "off" || !apiKeys.length) return { enabled: false };
  return { enabled: true, apiKeys, model: source.CONTENT_TOPICS_MODEL?.trim() || DEFAULT_MISSION_MODEL };
}
