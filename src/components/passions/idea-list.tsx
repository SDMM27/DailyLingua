"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { requestLesson } from "@/components/lesson/request-lesson";
import { languageStyle } from "@/components/ui/language-style";
import { Spinner } from "@/components/ui/primitives";
import { languageInfo } from "@/lib/domain/languages";
import type { Language } from "@/lib/schemas/common";
import { lessonIdeasResultSchema, type LessonIdea, type LessonIdeasResult } from "@/lib/schemas/passion";
import { StoryArt } from "./story-art";

const FAILED = "Les idées ne sont pas arrivées. Vérifie ta connexion et réessaie : ton étagère est gardée.";
const REFUSALS: Record<Exclude<LessonIdeasResult["status"], "ready">, string> = {
  guest: "Crée ton compte pour recevoir des idées.",
  level: "Les leçons sur mesure commencent au niveau B1.",
  empty: "Ajoute d’abord une passion à ton étagère.",
  limit: "Tu as déjà reçu beaucoup d’idées. Reviens un peu plus tard pour de nouvelles.",
  unavailable: "Les idées ne sont pas arrivées. Réessaie dans un instant.",
};

async function requestIdeas(language: Language, more: boolean): Promise<{ ideas: LessonIdea[] } | { error: string }> {
  try {
    const response = await fetch("/api/lesson-ideas", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ language, more }),
      signal: AbortSignal.timeout(110_000),
    });
    if (!response.ok) return { error: FAILED };
    const result = lessonIdeasResultSchema.parse(await response.json());
    return result.status === "ready" ? { ideas: result.ideas } : { error: REFUSALS[result.status] };
  } catch {
    return { error: FAILED };
  }
}

/** Three stories drawn from the shelf, one of them a surprise. A tap opens the lesson. */
export function IdeaList({
  language,
  initial,
  lessons,
  canCreate,
}: {
  language: Language;
  /** Null: none yet, or the shelf changed since. */
  initial: LessonIdea[] | null;
  /** Lessons that already exist, by subject. */
  lessons: Record<string, string>;
  canCreate: boolean;
}) {
  const router = useRouter();
  const [ideas, setIdeas] = useState(initial);
  const [searching, setSearching] = useState(initial === null);
  const [opening, setOpening] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const asked = useRef(false);
  const info = languageInfo(language);

  const search = useCallback(
    async (other: boolean) => {
      const result = await requestIdeas(language, other);
      setSearching(false);
      if ("error" in result) return setError(result.error);
      setIdeas(result.ideas);
      // So that « Back » finds the page with these ideas.
      router.refresh();
    },
    [language, router],
  );

  useEffect(() => {
    // Once, even when React mounts twice in development: each request is counted.
    if (initial !== null || asked.current) return;
    asked.current = true;
    void search(false);
  }, [initial, search]);

  function more() {
    setError(null);
    setSearching(true);
    void search(ideas !== null);
  }

  async function open(idea: LessonIdea) {
    if (opening) return;
    setOpening(idea.subject);
    setError(null);
    const result = await requestLesson(idea.subject, language);
    if ("id" in result) return router.push(`/lecon/${result.id}`);
    setOpening(null);
    setError(result.error);
  }

  if (searching) {
    return (
      <div role="status" className="flex min-h-[45dvh] flex-col items-center justify-center gap-4 text-center">
        <Spinner className="text-3xl text-ink-soft" />
        <p className="font-serif text-2xl font-semibold text-balance">Je feuillette ton étagère</p>
        <p className="text-sm text-muted">Une vingtaine de secondes, le temps de vérifier les sources.</p>
      </div>
    );
  }

  return (
    <>
      {ideas && (
        <ul className="divide-y divide-line lg:grid lg:grid-cols-3 lg:gap-6 lg:divide-y-0">
          {ideas.map((idea, i) => {
            const existing = lessons[idea.subject];
            const card = `grid w-full grid-cols-[88px_1fr] items-center gap-4 py-5 text-left lg:grid-cols-1 lg:content-start lg:rounded-3xl lg:p-4 ${
              idea.surprise ? `rounded-3xl px-4 ${languageStyle(language).softBg}` : ""
            }`;
            const inside = (
              <>
                <span className="block h-28 overflow-hidden rounded-t-[44px] rounded-b-xl lg:h-48 lg:rounded-t-[96px]">
                  <StoryArt scene={idea.surprise ? 2 : i} />
                </span>
                <span className="min-w-0 wrap-anywhere">
                  <span className={`mb-1 block text-[13px] ${idea.surprise ? `font-semibold ${languageStyle(language).text}` : "text-muted"}`}>
                    {idea.surprise ? `Surprise · ${idea.passion}` : idea.passion}
                  </span>
                  <span className="block font-serif text-xl leading-snug font-semibold">{idea.subject}</span>
                  <span className="mt-1.5 block text-[15px] leading-snug text-ink-soft">
                    {opening === idea.subject ? (
                      <>
                        <Spinner /> J’ouvre le dossier…
                      </>
                    ) : (
                      <span lang={language} dir={info.dir}>
                        {idea.title}
                      </span>
                    )}
                  </span>
                </span>
              </>
            );
            return (
              <li key={idea.subject} className={idea.surprise ? "pt-4 lg:pt-0" : ""}>
                {existing ? (
                  <Link href={`/lecon/${existing}`} className={card}>
                    {inside}
                  </Link>
                ) : (
                  <button type="button" onClick={() => open(idea)} disabled={!canCreate || opening !== null} className={card}>
                    {inside}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
      <p role="alert" className="mt-5 text-center text-[15px] text-danger empty:hidden">
        {error}
      </p>
      <div className="mt-8 flex flex-wrap items-center justify-center gap-x-7 gap-y-1 text-[15px] font-medium text-ink-soft">
        <button type="button" onClick={more} disabled={!canCreate || opening !== null} className="min-h-11 underline underline-offset-4 disabled:opacity-40">
          {ideas ? "D’autres histoires" : "Réessayer"}
        </button>
        <Link href="/passions" className="inline-flex min-h-11 items-center underline underline-offset-4">
          Mon étagère
        </Link>
      </div>
    </>
  );
}
