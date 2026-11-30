"use client";

import type { ScriptUnit } from "@dailylingua/schemas";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ClipButton } from "./item-view";
import { ShellBody, ShellFooter } from "./unit-shell";

/**
 * Step « Mots » of a writing unit: the words the learner can now read, one card each. A tap shows how the word reads
 * (transliteration) and what it means, so the learner reads first and checks after; the first tap also marks the word
 * as understood, with a small celebration. A second tap hides the meaning again, but the word stays understood.
 * « Continuer » waits until every word has been opened once, so no later item asks about a word never shown.
 */
export function WordsStep({ unit, locale, animate = true, onFinished }: {
  unit: ScriptUnit;
  locale: "fr" | "en";
  /** Plays the "understood" celebration (the "full" celebrations setting); otherwise the card switches at once. */
  animate?: boolean;
  onFinished(): void;
}) {
  const t = useTranslations("unitScript");
  const reader = useTranslations("reader");
  const actions = useTranslations("common.actions");
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set());
  const [seen, setSeen] = useState<ReadonlySet<string>>(new Set());
  const toggle = (id: string) => {
    setOpen((current) => {
      const next = new Set(current);
      if (!next.delete(id)) next.add(id);
      return next;
    });
    setSeen((current) => (current.has(id) ? current : new Set(current).add(id)));
  };
  const total = unit.words.length;
  const done = unit.words.filter((word) => seen.has(word.id)).length;
  const complete = done === total;
  return (
    <>
      <ShellBody>
        <p className="text-muted" lang={locale}>{t("wordsIntro")}</p>
        {unit.words.some((word) => word.audio === null) && <p role="status" className="mt-1 text-sm text-muted">{reader("audioPending")}</p>}
        <ul className="mt-6 grid gap-3">
          {unit.words.map((word) => {
            const shown = open.has(word.id);
            const understood = seen.has(word.id);
            return (
              <li
                key={word.id}
                className={`relative flex items-center gap-3 rounded-2xl border-2 px-3 py-2 transition-colors duration-[var(--motion-fast)] ${
                  understood ? "border-success bg-success-soft" : "border-line bg-surface"
                } ${understood && animate ? "m-celebrate" : ""}`}
              >
                <ClipButton path={word.audio} label={t("listenWord", { word: word.text })} quiet />
                <button
                  type="button"
                  aria-expanded={shown}
                  aria-label={t("wordToggle", { word: word.text })}
                  onClick={() => toggle(word.id)}
                  className="min-h-14 min-w-0 flex-1 text-start transition-transform duration-[var(--motion-press)] active:scale-[0.97]"
                >
                  <span className="block font-display text-[30px] leading-tight" lang={unit.language}>{word.text}</span>
                  {shown && (
                    <span className={`block text-[15px] text-muted ${animate ? "m-reveal" : ""}`}>
                      <span className="font-mono">{word.latin}</span>
                      <span lang={locale}> · {word.translation[locale]}</span>
                    </span>
                  )}
                </button>
                {understood && (
                  <span className={`flex shrink-0 items-center gap-1 text-sm font-semibold text-success ${animate ? "m-pop" : ""}`} lang={locale}>
                    <svg viewBox="0 0 24 24" aria-hidden="true" className="size-5" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M5 12.5l4.5 4.5L19 7.5" className={animate ? "m-tick" : undefined} />
                    </svg>
                    {t("wordUnderstood")}
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      </ShellBody>
      <ShellFooter>
        <p role="status" className={`mb-2 text-center text-sm ${complete ? "text-success" : "text-muted"}`} lang={locale}>
          {complete ? t("wordsAllRead") : t("wordsProgress", { done, total })}
        </p>
        <Button onClick={onFinished} disabled={!complete}>{actions("continue")}</Button>
      </ShellFooter>
    </>
  );
}
