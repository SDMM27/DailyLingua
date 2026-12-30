"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { languageStyle } from "@/components/ui/language-style";
import { Spinner } from "@/components/ui/primitives";
import { languageInfo } from "@/lib/domain/languages";
import type { Language } from "@/lib/schemas/common";
import { CUSTOM_LESSON_LIMITS, createCustomLessonResultSchema, type CreateCustomLessonResult } from "@/lib/schemas/custom-lesson";

const SHOWN = 3;
const FAILED = "La leçon n’a pas pu démarrer. Vérifie ta connexion et réessaie.";
const REFUSALS: Record<Exclude<CreateCustomLessonResult["status"], "started">, string> = {
  guest: "Crée ton compte pour avoir des leçons sur mesure.",
  level: "Les leçons sur mesure commencent au niveau B1.",
  busy: "Une leçon est déjà en préparation. Elle sera bientôt dans tes leçons, plus bas.",
  limit: "Le nombre de nouvelles leçons est atteint pour le moment. Tu peux relire les tiennes autant que tu veux.",
  unavailable: "Les leçons sur mesure ne sont pas disponibles pour le moment.",
};

async function requestLesson(subject: string, language: Language): Promise<{ id: string } | { error: string }> {
  try {
    const response = await fetch("/api/lessons", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ subject, language }),
      signal: AbortSignal.timeout(20_000),
    });
    if (!response.ok) return { error: FAILED };
    const result = createCustomLessonResultSchema.parse(await response.json());
    return result.status === "started" ? { id: result.id } : { error: REFUSALS[result.status] };
  } catch {
    return { error: FAILED };
  }
}

export function LessonStart({
  languages,
  initialLanguage,
  initialSubject,
  suggestions,
  canCreate,
  isGuest,
}: {
  languages: Language[];
  initialLanguage: Language;
  initialSubject: string;
  suggestions: string[];
  canCreate: boolean;
  isGuest: boolean;
}) {
  const router = useRouter();
  const [subject, setSubject] = useState(initialSubject);
  const [language, setLanguage] = useState(initialLanguage);
  const [first, setFirst] = useState(0);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const shown = Array.from({ length: Math.min(SHOWN, suggestions.length) }, (_, i) => suggestions[(first + i) % suggestions.length]);

  async function start(event: FormEvent) {
    event.preventDefault();
    setStarting(true);
    setError(null);
    const result = await requestLesson(subject.trim(), language);
    if ("id" in result) return router.push(`/lecon/${result.id}`);
    setStarting(false);
    setError(result.error);
  }

  return (
    <form onSubmit={start}>
      <label htmlFor="lesson-subject" className="sr-only">
        Ton sujet
      </label>
      <input
        id="lesson-subject"
        value={subject}
        onChange={(event) => setSubject(event.target.value)}
        maxLength={CUSTOM_LESSON_LIMITS.subject}
        placeholder="Écris ce qui t’intrigue"
        autoComplete="off"
        className="min-h-14 w-full rounded-2xl border border-line bg-surface px-4 text-[17px]"
      />

      <p className="mt-7 mb-3 text-sm text-muted">Une idée, d’après tes centres d’intérêt</p>
      <ul className="flex flex-wrap gap-2">
        {shown.map((suggestion) => (
          <li key={suggestion}>
            <button
              type="button"
              onClick={() => setSubject(suggestion)}
              aria-pressed={subject === suggestion}
              className={`min-h-11 rounded-full border px-4 text-left text-[15px] ${subject === suggestion ? "border-ink bg-surface-sunk" : "border-line bg-surface"}`}
            >
              {suggestion}
            </button>
          </li>
        ))}
      </ul>
      {suggestions.length > SHOWN && (
        <button
          type="button"
          onClick={() => setFirst((first + SHOWN) % suggestions.length)}
          className="mt-2 min-h-11 text-[15px] font-medium text-ink-soft underline underline-offset-4"
        >
          D’autres idées
        </button>
      )}

      {languages.length > 1 && (
        <fieldset className="mt-8">
          <legend className="mb-3 text-sm text-muted">À lire en</legend>
          <div className="flex flex-wrap gap-2">
            {languages.map((code) => (
              <label
                key={code}
                className={`inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full border px-4 text-[15px] has-focus-visible:outline-2 has-focus-visible:outline-offset-2 ${code === language ? "border-ink bg-surface-sunk" : "border-line bg-surface"}`}
              >
                <input type="radio" name="language" value={code} checked={code === language} onChange={() => setLanguage(code)} className="sr-only" />
                <span className={`size-2 rounded-full ${languageStyle(code).bg}`} aria-hidden="true" />
                {languageInfo(code).nameFr}
              </label>
            ))}
          </div>
        </fieldset>
      )}

      <button
        type="submit"
        disabled={!canCreate || starting || subject.trim().length < 2}
        className="mt-10 flex min-h-13 w-full items-center justify-center gap-2 rounded-full bg-ink px-6 font-semibold text-paper disabled:opacity-40"
      >
        {starting && <Spinner />} Ouvrir le dossier
      </button>
      {isGuest && (
        <p className="mt-3 text-center text-sm text-ink-soft">
          <Link href="/creer-mon-compte" className="underline underline-offset-4">
            Crée ton compte
          </Link>{" "}
          pour avoir des leçons sur mesure.
        </p>
      )}
      <p role="alert" className="mt-3 text-center text-sm text-danger empty:hidden">
        {error}
      </p>
    </form>
  );
}
