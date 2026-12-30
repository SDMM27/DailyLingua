import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { z } from "zod";
import { LessonStart } from "@/components/lesson/lesson-start";
import { Card, DemoNotice, LanguageTag, PageHeader, SectionTitle } from "@/components/ui/primitives";
import { getRepository, requirePreferences } from "@/lib/data/repository";
import { suggestSubjects } from "@/lib/domain/lesson-subjects";
import { CUSTOM_LESSON_LEVELS, CUSTOM_LESSON_LIMITS } from "@/lib/schemas/custom-lesson";

export const metadata: Metadata = { title: "Leçon sur mesure" };

export default async function LessonsPage({ searchParams }: { searchParams: Promise<{ depuis?: string | string[]; idee?: string | string[] }> }) {
  await connection();
  const preferences = await requirePreferences();
  const repository = await getRepository();
  if (!repository.canCreateLessons) notFound();
  const [{ depuis, idee }, lessons] = await Promise.all([searchParams, repository.listCustomLessons()]);
  // A link from a lesson names the lesson, never its subject: addresses end up in the server's logs.
  const from = z.uuid().safeParse(depuis);
  const previous = from.success ? await repository.getCustomLesson(from.data) : null;
  const next = previous?.status === "ready" ? previous.content.nextSubjects[Number(idee)] : previous?.subject;
  const goals = preferences.goals.filter((goal) => CUSTOM_LESSON_LEVELS.includes(goal.level));
  const topics = [...new Set(goals.flatMap((goal) => goal.topics))];

  return (
    <>
      <PageHeader eyebrow="Leçon sur mesure" title="Qu’as-tu envie de découvrir ?">
        Choisis un sujet que tu aimes : tu reçois une histoire vraie à lire dans la langue que tu apprends.
      </PageHeader>
      {repository.isDemo && (
        <DemoNotice>Mode démonstration : la création est désactivée, mais tu peux ouvrir la leçon d’exemple.</DemoNotice>
      )}
      <Link href="/passions" className="mb-8 block rounded-3xl bg-surface-sunk p-5">
        <span className="block font-serif text-xl font-semibold">Mes passions</span>
        <span className="mt-1 block text-[15px] leading-relaxed text-ink-soft">Dis ce que tu aimes, et reçois trois histoires vraies.</span>
      </Link>
      {goals.length > 0 ? (
        <LessonStart
          languages={goals.map((goal) => goal.language)}
          initialLanguage={goals.find((goal) => goal.language === previous?.language)?.language ?? goals[0].language}
          initialSubject={next?.slice(0, CUSTOM_LESSON_LIMITS.subject) ?? ""}
          suggestions={suggestSubjects(topics, 12, new Date().getDate())}
          canCreate={!repository.isDemo && !repository.isGuest}
          isGuest={repository.isGuest}
        />
      ) : (
        <Card className="text-[15px] leading-relaxed text-ink-soft">
          Les leçons sur mesure commencent au niveau B1 : avant, un texte sur un sujet choisi serait trop difficile pour être
          agréable. Continue ta mission du jour, elles t’attendent ici.
        </Card>
      )}

      {lessons.length > 0 && (
        <section className="mt-14">
          <SectionTitle>Tes leçons</SectionTitle>
          <Card className="py-1 sm:py-2">
            <ul className="divide-y divide-line">
              {lessons.map((lesson) => (
                <li key={lesson.id}>
                  <Link href={`/lecon/${lesson.id}`} className="flex min-h-16 items-center justify-between gap-4 py-3">
                    <span className="min-w-0">
                      <span className="block font-serif text-lg leading-snug wrap-anywhere font-semibold">{lesson.title ?? lesson.subject}</span>
                      <span className="text-xs text-muted">
                        {lesson.status === "preparing" ? "En préparation" : lesson.finished ? "Terminée" : "À lire"} · {lesson.level}
                      </span>
                    </span>
                    <LanguageTag language={lesson.language} />
                  </Link>
                </li>
              ))}
            </ul>
          </Card>
        </section>
      )}
    </>
  );
}
