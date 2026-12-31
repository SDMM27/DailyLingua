"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ACCENT_BUTTON } from "@/components/voyage/accent-button";
import { appendPicks } from "@/lib/domain/content-pick";
import { CONTENT_TYPE_LABELS, topicLabel } from "@/lib/domain/labels";
import { languageInfo } from "@/lib/domain/languages";
import type { ContentProposal } from "@/lib/generation/generate-mission";
import type { Language } from "@/lib/schemas/common";
import { QuestFrame } from "./quest-frame";

/**
 * Before the quests of the day are written, the learner picks the content of each language, one language per screen:
 * they are written together, so the choice cannot wait for the next quest. The first content is recommended (or
 * already picked in the reading list) and selected by default, so one tap per language is enough.
 */
export function ContentChoice({
  proposals,
  language: first,
  pickMissing = false,
  onPrepare,
}: {
  proposals: ContentProposal[];
  /** The language of the quest: chosen first. */
  language: Language;
  /** The content picked in the reading list cannot be used. */
  pickMissing?: boolean;
  onPrepare: (choices: Partial<Record<Language, string>>) => void;
}) {
  const [ordered] = useState(() => [...proposals].sort((a, b) => Number(b.language === first) - Number(a.language === first)));
  const [step, setStep] = useState(0);
  const [choices, setChoices] = useState<Partial<Record<Language, string>>>(() =>
    Object.fromEntries(proposals.map((p) => [p.language, p.options[0].id])),
  );
  const heading = useRef<HTMLHeadingElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const { language, options, picked, subject } = ordered[step];
  const onSubject = subject ? options.filter((o) => o.topics.includes(subject)).length : options.length;
  const last = step === ordered.length - 1;

  const moved = useRef(false);
  useEffect(() => {
    if (step === 0 && !moved.current) return;
    moved.current = true;
    if (body.current) body.current.scrollTop = 0;
    heading.current?.focus({ preventScroll: true });
  }, [step]);

  /** The reading list of this language; what the learner chose for the others comes back with the pick. */
  const others = proposals
    .filter((p) => p.language !== language && (p.picked || choices[p.language] !== p.options[0].id))
    .flatMap((p) => choices[p.language] ?? []);
  const moreHref = `/lire?${appendPicks(new URLSearchParams({ langue: language }), others)}` as const;

  return (
    <QuestFrame
      language={language}
      progress={ordered.length > 1 ? { value: step, total: ordered.length } : undefined}
      onBack={step > 0 ? () => setStep(step - 1) : undefined}
      bodyRef={body}
      footer={
        <button type="button" onClick={() => (last ? onPrepare(choices) : setStep(step + 1))} className={ACCENT_BUTTON}>
          {last ? "Préparer ma quête" : "Continuer"}
        </button>
      }
    >
      <h1 ref={heading} tabIndex={-1} className="font-serif text-[1.75rem] leading-tight font-semibold tracking-tight text-balance focus:outline-none">
        {step === 0 ? `${options.every((o) => o.type === "video") ? "Quelle vidéo" : "Qu’est-ce qui"} te tente en ${languageInfo(language).nameFr.toLowerCase()} ?` : `Et pour ta quête en ${languageInfo(language).nameFr.toLowerCase()} ?`}
      </h1>
      {step > 0 && <p className="mt-2 text-[15px] text-ink-soft">Tes quêtes du jour sont préparées ensemble.</p>}
      {subject && (
        <p className="mt-2 text-[15px] text-ink-soft">
          Sujet de la semaine : {topicLabel(subject).toLocaleLowerCase("fr")}.
          {onSubject === 0 && !picked && " Rien de nouveau à ton niveau aujourd’hui : voici d’autres sujets."}
          {onSubject > 0 && onSubject < options.length && !picked && " Peu de contenus à ton niveau aujourd’hui : on complète."}{" "}
          {/* Another subject would drop the content picked in the reading list. */}
          {!picked && (
            <Link href={`/sujet?langue=${language}&pour=${first}`} className="-my-3 inline-block py-3 underline underline-offset-4">
              Changer
            </Link>
          )}
        </p>
      )}
      {pickMissing && step === 0 && (
        <p role="status" className="mt-3 text-[15px]">
          Ce contenu ne peut pas servir aujourd’hui : tu l’as déjà travaillé récemment, ou il n’est plus disponible.
        </p>
      )}
      <fieldset key={language} className="mt-6 space-y-3">
        <legend className="sr-only">Contenu en {languageInfo(language).nameFr.toLowerCase()}</legend>
        {options.map((option, index) => (
          <label
            key={option.id}
            className="relative flex min-h-16 cursor-pointer items-center gap-3 rounded-2xl border-2 border-line bg-surface px-4 py-3.5 has-checked:border-[var(--accent)] has-focus-visible:outline-2 has-focus-visible:outline-offset-2"
          >
            <input
              type="radio"
              name={`content-${language}`}
              value={option.id}
              checked={choices[language] === option.id}
              onChange={() => setChoices((current) => ({ ...current, [language]: option.id }))}
              className="sr-only"
            />
            <span className="min-w-0 flex-1">
              {index === 0 && <span className="block text-[13px] font-bold text-[color-mix(in_srgb,var(--accent)_80%,var(--ink))]">{picked ? "Ton choix" : "Recommandé"}</span>}
              <span lang={language} dir="auto" className="line-clamp-3 font-serif text-[17px] wrap-anywhere leading-snug font-semibold">
                {option.title}
              </span>
              <span className="mt-1 block text-sm text-ink-soft">
                {CONTENT_TYPE_LABELS[option.type]} · {option.durationMinutes} min · {option.difficulty}
              </span>
            </span>
          </label>
        ))}
      </fieldset>
      <Link href={moreHref} className="mx-auto mt-3 inline-flex min-h-11 items-center text-sm text-ink-soft underline underline-offset-4">
        Voir d’autres contenus
      </Link>
    </QuestFrame>
  );
}
