import type { CSSProperties } from "react";
import { type Accent, languageInfo } from "@/lib/domain/languages";
import type { Language } from "@/lib/schemas/common";

export interface AccentStyle {
  text: string;
  bg: string;
  softBg: string;
  border: string;
  ring: string;
}

/** Static class names per accent (Tailwind can only see literal class strings). */
const ACCENT_STYLE: Record<Accent, AccentStyle> = {
  indigo: { text: "text-indigo", bg: "bg-indigo", softBg: "bg-indigo-soft", border: "border-indigo", ring: "ring-indigo" },
  terracotta: { text: "text-terracotta", bg: "bg-terracotta", softBg: "bg-terracotta-soft", border: "border-terracotta", ring: "ring-terracotta" },
  olive: { text: "text-olive", bg: "bg-olive", softBg: "bg-olive-soft", border: "border-olive", ring: "ring-olive" },
  plum: { text: "text-plum", bg: "bg-plum", softBg: "bg-plum-soft", border: "border-plum", ring: "ring-plum" },
  teal: { text: "text-teal", bg: "bg-teal", softBg: "bg-teal-soft", border: "border-teal", ring: "ring-teal" },
  ochre: { text: "text-ochre", bg: "bg-ochre", softBg: "bg-ochre-soft", border: "border-ochre", ring: "ring-ochre" },
  berry: { text: "text-berry", bg: "bg-berry", softBg: "bg-berry-soft", border: "border-berry", ring: "ring-berry" },
  azure: { text: "text-azure", bg: "bg-azure", softBg: "bg-azure-soft", border: "border-azure", ring: "ring-azure" },
  fern: { text: "text-fern", bg: "bg-fern", softBg: "bg-fern-soft", border: "border-fern", ring: "ring-fern" },
  graphite: { text: "text-graphite", bg: "bg-graphite", softBg: "bg-graphite-soft", border: "border-graphite", ring: "ring-graphite" },
};

export function languageStyle(language: Language): AccentStyle {
  return ACCENT_STYLE[languageInfo(language).accent];
}

/** For a `.voyage` element (globals.css): the language's colour, from which the scene's shades derive. */
export function accentVars(language: Language): CSSProperties {
  return { "--accent": `var(--${languageInfo(language).accent})` } as CSSProperties;
}
