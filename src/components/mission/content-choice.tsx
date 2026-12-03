"use client";

import { useState } from "react";
import type { ContentProposal } from "@/lib/generation/generate-mission";
import type { Language } from "@/lib/schemas/common";
import { CONTENT_TYPE_LABELS } from "@/lib/domain/labels";
import { ArrowRightIcon } from "@/components/icons";
import { Card, Eyebrow, LanguageTag } from "@/components/ui/primitives";
import { languageStyle } from "@/components/ui/language-style";

/**
 * Before the mission is written: per language, the learner picks the content to work on among a
 * few varied ones. The first is recommended and selected by default, so one tap is enough.
 */
export function ContentChoice({
  proposals,
  onPrepare,
}: {
  proposals: ContentProposal[];
  onPrepare: (choices: Partial<Record<Language, string>>) => void;
}) {
  const [choices, setChoices] = useState<Partial<Record<Language, string>>>(() =>
    Object.fromEntries(proposals.map((p) => [p.language, p.options[0].id])),
  );

  return (
    <Card>
      <Eyebrow>Mission du jour</Eyebrow>
      <p className="mt-2 font-serif text-lg">Sur quoi veux-tu travailler aujourd’hui ?</p>
      <p className="mt-1 text-sm text-ink-soft">
        Choisis un contenu par langue. On rédige ensuite les exercices à partir de celui-ci.
      </p>

      <div className="mt-6 space-y-7">
        {proposals.map(({ language, options }) => (
          <fieldset key={language}>
            <legend className="mb-3">
              <LanguageTag language={language} />
            </legend>
            <div className="space-y-2.5">
              {options.map((option, index) => {
                const selected = choices[language] === option.id;
                return (
                  <label
                    key={option.id}
                    className={`flex min-h-11 cursor-pointer items-center gap-3 rounded-2xl border px-4 py-3 transition-colors ${
                      selected ? `border-ink ${languageStyle(language).softBg}` : "border-line hover:bg-surface-sunk"
                    }`}
                  >
                    <input
                      type="radio"
                      name={`content-${language}`}
                      value={option.id}
                      checked={selected}
                      onChange={() => setChoices((current) => ({ ...current, [language]: option.id }))}
                      className="size-4 shrink-0 accent-ink"
                    />
                    <span className="min-w-0 flex-1">
                      <span lang={language} className="block font-serif text-[16px] leading-snug font-medium">
                        {option.title}
                      </span>
                      <span className="mt-0.5 block text-xs text-muted">
                        {CONTENT_TYPE_LABELS[option.type]} · {option.sourceName} · {option.durationMinutes} min ·{" "}
                        {option.difficulty}
                      </span>
                    </span>
                    {index === 0 && (
                      <span className="shrink-0 rounded-full bg-ink px-2.5 py-1 text-xs font-semibold text-paper">
                        Recommandé
                      </span>
                    )}
                  </label>
                );
              })}
            </div>
          </fieldset>
        ))}
      </div>

      <button
        type="button"
        onClick={() => onPrepare(choices)}
        className="mt-7 inline-flex min-h-11 items-center gap-2 rounded-full bg-ink px-5 text-sm font-semibold text-paper"
      >
        Préparer ma mission
        <ArrowRightIcon width={14} height={14} />
      </button>
    </Card>
  );
}
