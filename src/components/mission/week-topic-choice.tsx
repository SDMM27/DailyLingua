"use client";

import type { Route } from "next";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { callAction } from "@/components/app-update/call-action";
import { setWeekTopic } from "@/app/actions/week-topic";
import { ACCENT_BUTTON } from "@/components/voyage/accent-button";
import { topicLabel } from "@/lib/domain/labels";
import type { Language } from "@/lib/schemas/common";
import { TOPICS, type Topic } from "@/lib/schemas/preferences";
import { QuestFrame } from "./quest-frame";

/** The subject of the week in one language: one of the learner's domains, any other one, or a surprise. */
export function WeekTopicChoice({
  language,
  languageName,
  interests,
  current,
  next,
  back,
  skip,
  questReady,
}: {
  language: Language;
  /** Given when the learner has several languages. */
  languageName?: string;
  interests: readonly Topic[];
  /** Selected at first; null: « Surprends-moi ». */
  current: Topic | null;
  /** Where to go once the choice is saved. */
  next: Route;
  /** The subject asked just before, in another language. */
  back?: Route;
  /** The way on when the choice cannot be saved. */
  skip: Route;
  /** Today's quest is written: the choice counts from the next one. */
  questReady: boolean;
}) {
  const router = useRouter();
  const [topic, setTopic] = useState(current);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const mine = TOPICS.filter((t) => interests.includes(t));
  const others = TOPICS.filter((t) => !interests.includes(t));

  function save() {
    setError(null);
    startTransition(async () => {
      const result = await callAction(() => setWeekTopic({ language, topic }));
      if (result.ok) router.push(next);
      else setError(`Ton choix n’a pas été enregistré : ${result.error}`);
    });
  }

  const option = (value: Topic | null, label: string, hint?: string) => (
    <label
      key={label}
      className={`relative flex min-h-14 cursor-pointer flex-col justify-center rounded-2xl border-2 border-line bg-surface px-4 py-2 has-checked:border-[var(--accent)] has-focus-visible:outline-2 has-focus-visible:outline-offset-2 ${value ? "" : "col-span-2"}`}
    >
      <input type="radio" name="topic" checked={topic === value} onChange={() => setTopic(value)} className="sr-only" />
      <span className="font-semibold">{label}</span>
      {hint && <span className="text-sm text-ink-soft">{hint}</span>}
    </label>
  );

  return (
    <QuestFrame
      language={language}
      onBack={back && (() => router.push(back))}
      footer={
        <>
          {error && (
            <p role="alert" className="mb-3 rounded-2xl bg-danger-soft px-4 py-3 text-sm text-danger">
              {error}
            </p>
          )}
          <button type="button" onClick={save} disabled={pending} className={ACCENT_BUTTON}>
            {pending ? "Un instant…" : "C’est parti"}
          </button>
          {error && (
            <Link href={skip} className="flex min-h-12 items-center justify-center text-sm font-semibold text-ink-soft underline underline-offset-4">
              Continuer sans choisir
            </Link>
          )}
        </>
      }
    >
      <h1 className="font-serif text-[1.75rem] leading-tight font-semibold tracking-tight text-balance">
        De quoi as‑tu envie cette semaine{languageName && ` en ${languageName}`} ?
      </h1>
      <p className="mt-2 text-[15px] text-ink-soft">
        {questReady
          ? "Ta quête du jour est déjà prête : ton choix compte dès la prochaine."
          : "Tu restes sur ce sujet pour revoir les mêmes mots. Tu peux en changer quand tu veux."}
      </p>
      <fieldset className="mt-6">
        <legend className="sr-only">Sujet de la semaine</legend>
        <div className="grid grid-cols-2 gap-2.5">
          {mine.map((t) => option(t, topicLabel(t)))}
          {option(null, "Surprends-moi", mine.length > 0 ? "Un de tes thèmes, à tour de rôle" : "Un peu de tout, à ton niveau")}
        </div>
        {others.length > 0 && (
          <details className="mt-3" open={mine.length === 0 || (current !== null && others.includes(current))}>
            <summary className="flex min-h-11 cursor-pointer items-center text-sm font-semibold text-ink-soft underline underline-offset-4">Voir d’autres thèmes</summary>
            <div className="mt-2 grid grid-cols-2 gap-2.5">{others.map((t) => option(t, topicLabel(t)))}</div>
          </details>
        )}
      </fieldset>
    </QuestFrame>
  );
}
