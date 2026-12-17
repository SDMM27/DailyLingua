import type { SourceAccess } from "@/lib/schemas/content";
import type { CefrLevel, ContentType } from "@/lib/schemas/common";
import type { ActivityKind } from "@/lib/schemas/mission";
import type { MusicStyle } from "@/lib/schemas/music";
import type { PlacementConfidence } from "@/lib/schemas/placement";
import type { DifficultyMode, LanguagePurpose, Topic } from "@/lib/schemas/preferences";
import type { ReviewMode } from "@/lib/schemas/vocabulary";

export const CONTENT_TYPE_LABELS: Record<ContentType, string> = {
  article: "Article",
  podcast: "Podcast",
  video: "Vidéo",
  interview: "Interview",
};

export const SOURCE_ACCESS_LABELS: Record<SourceAccess, string> = {
  free: "gratuit",
  metered: "accès limité",
  paywalled: "payant",
};

export const ACTIVITY_LABELS: Record<ActivityKind, string> = {
  reading: "Lecture",
  listening: "Écoute",
  watching: "Visionnage",
  comprehension: "Compréhension",
  vocabulary: "Expressions",
  writing: "Production écrite",
  speaking: "Production orale",
  recall: "Quiz de vocabulaire",
};

export const DIFFICULTY_LABELS: Record<DifficultyMode, { title: string; hint: string }> = {
  comfortable: { title: "Confort", hint: "Un cran sous ton niveau, pour lire vite" },
  matched: { title: "Adaptée", hint: "À ton niveau actuel" },
  challenge: { title: "Défi", hint: "Un cran au-dessus, pour progresser" },
};

export const LANGUAGE_PURPOSE_LABELS: Record<LanguagePurpose, { title: string; hint: string }> = {
  general: { title: "Général", hint: "Un peu de tout" },
  conversational: { title: "Conversation", hint: "Parler au quotidien, registre familier" },
  professional: { title: "Professionnel", hint: "Réunions, e-mails, registre soutenu" },
  travel: { title: "Voyage", hint: "Situations pratiques sur place" },
  exam: { title: "Examen", hint: "Préparer une certification" },
};

export const PLACEMENT_CONFIDENCE_LABELS: Record<PlacementConfidence, { title: string; hint: string }> = {
  low: { title: "faible", hint: "Résultat approximatif : tes réponses varient beaucoup. Tu pourras refaire le test plus tard." },
  medium: { title: "moyenne", hint: "Tu es entre deux niveaux : garde celui qui te semble le plus juste." },
  high: { title: "élevée", hint: "Résultat net : tes réponses vont clairement dans ce sens." },
};

/** What each CEFR level means, in the learner's words (test result, level choice). */
export const CEFR_LEVEL_LABELS: Record<CefrLevel, string> = {
  A1: "Débutant : les tout premiers mots et phrases.",
  A2: "Élémentaire : la vie de tous les jours, en phrases simples.",
  B1: "Intermédiaire : tu te débrouilles dans la plupart des situations.",
  B2: "Avancé : tu suis une discussion ou un article sans trop d’effort.",
  C1: "Autonome : tu comprends des textes longs et exigeants.",
  C2: "Maîtrise : tu comprends à peu près tout.",
};

export const REVIEW_MODE_LABELS: Record<ReviewMode, string> = {
  flip: "Cartes",
  translate: "Traduire",
  produce: "Écrire le mot",
  listen: "Écouter",
  cloze: "Phrase à trou",
};

/** Weekdays by ISO number (index 0 = Monday): initial, short name and full name. */
export const WEEKDAY_INITIALS = ["L", "M", "M", "J", "V", "S", "D"] as const;
export const WEEKDAY_SHORT_NAMES = ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"] as const;
export const WEEKDAY_NAMES = ["lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"] as const;

/** A domain as shown to the learner: the stored lowercase label with a leading capital (« Économie »). */
export function topicLabel(topic: Topic): string {
  return topic.charAt(0).toLocaleUpperCase("fr") + topic.slice(1);
}

export const MUSIC_STYLE_LABELS: Record<MusicStyle, string> = {
  pop: "Pop",
  rock: "Rock",
  rap: "Rap / hip-hop",
  electro: "Électro",
  acoustique: "Acoustique / folk",
};
