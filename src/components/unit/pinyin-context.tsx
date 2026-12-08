"use client";

import { createContext, useContext } from "react";

/** The pinyin of the unit's Chinese texts, by text, and whether the learner has switched it on. */
export const PinyinContext = createContext<{ map: Record<string, string>; shown: boolean } | null>(null);

/** The pinyin line to show under a text: nothing outside a pinyin unit, when switched off or when the text is unknown. */
export function usePinyinOf(text: string): string | undefined {
  const context = useContext(PinyinContext);
  return context?.shown ? context.map[text] : undefined;
}

/** A small muted pinyin line under a Chinese text. */
export function PinyinLine({ text, className = "" }: { text: string; className?: string }) {
  const reading = usePinyinOf(text);
  return reading ? <span className={`block text-sm font-normal text-muted ${className}`}>{reading}</span> : null;
}
