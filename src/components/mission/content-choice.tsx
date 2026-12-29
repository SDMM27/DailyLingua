"use client";

import Link from "next/link";
import { useState } from "react";
import type { ContentProposal } from "@/lib/generation/generate-mission";
import type { Language } from "@/lib/schemas/common";
import { appendPicks } from "@/lib/domain/content-pick";
import { CONTENT_TYPE_LABELS } from "@/lib/domain/labels";
import { ArrowRightIcon } from "@/components/icons";
import { Card, Eyebrow, LanguageTag } from "@/components/ui/primitives";
import { languageStyle } from "@/components/ui/language-style";

/**
 * Before the mission is written: per language, the learner picks the content to work on among a
 * few varied ones, or in the reading list. The first is recommended (or already picked in the reading
 * list) and selected by default, so one tap is enough.
 */
export function ContentChoice({
  proposals,
  pickMissing = false,
  onPrepare,
}: {
  proposals: ContentProposal[];
  /** The content picked in the reading list cannot be used. */
  pickMissing?: boolean;
  onPrepare: (choices: Partial<Record<Language, string>>) => void;
}) {
  const [choices, setChoices] = useState<Partial<Record<Language, string>>>(() =>
    Object.fromEntries(proposals.map((p) => [p.language, p.options[0].id])),
  );

  /** The reading list of a language; what the learner chose for the other languages comes back with the pick. */
  function moreHref(language: Language): string {
    const others = proposals
      .filter((p) => p.language !== language && (p.picked || choices[p.language] !== p.options[0].id))
      .flatMap((p) => choices[p.language] ?? []);
    return `/lire?${appendPicks(new URLSearchParams({ langue: language }), others)}`;
  }

  return (
    <Card>
      <Eyebrow>Mission du jour</Eyebrow>
      <p className="mt-2 font-serif text-lg">Sur quoi veux-tu travailler aujourd’hui ?</p>
      <p className="mt-1 text-sm text-ink-soft">
        Choisis un contenu par langue. On rédige ensuite les exercices à partir de celui-ci.
      </p>
      {pickMissing && (
        <p role="status" className="mt-3 text-sm">
          Ce contenu ne peut pas servir aujourd’hui : tu l’as déjà travaillé récemment, ou il n’est plus disponible.
        </p>
      )}

      <div className="mt-6 space-y-7">
        {proposals.map(({ language, options, picked }) => (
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
                        {picked ? "Ton choix" : "Recommandé"}
                      </span>
                    )}
                  </label>
                );
              })}
            </div>
            <Link
              href={moreHref(language)}
              className="mt-1 inline-flex min-h-11 items-center text-sm text-ink-soft underline underline-offset-4"
            >
              Voir d’autres contenus
            </Link>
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
