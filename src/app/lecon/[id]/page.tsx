import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { z } from "zod";
import { LessonPreparing } from "@/components/lesson/lesson-preparing";
import { LessonView } from "@/components/lesson/lesson-view";
import { DemoNotice, PageHeader } from "@/components/ui/primitives";
import { WordLookupProvider } from "@/components/vocabulary/word-lookup";
import { videoDetails } from "@/lib/content/youtube-search";
import { getRepository } from "@/lib/data/repository";

export const metadata: Metadata = { title: "Leçon sur mesure" };

export default async function LessonPage({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const id = z.uuid().safeParse((await params).id);
  const repository = await getRepository();
  if (!id.success || !repository.canCreateLessons) notFound();
  const lesson = await repository.getCustomLesson(id.data);
  if (!lesson) notFound();

  if (lesson.status === "preparing") return <LessonPreparing step={lesson.step} subject={lesson.subject} />;
  if (lesson.status === "failed") {
    return (
      <>
        <PageHeader eyebrow="Leçon sur mesure" title="Cette histoire n’a pas pu s’écrire">
          Il n’y avait peut-être pas assez de sources fiables sur « {lesson.subject} », ou un service n’a pas répondu. Essaie
          un sujet plus précis : une personne, un lieu ou un événement.
        </PageHeader>
        <Link
          href={`/lecon?${new URLSearchParams({ sujet: lesson.subject, langue: lesson.language })}`}
          className="flex min-h-12 w-full items-center justify-center rounded-full bg-ink px-6 font-semibold text-paper"
        >
          Changer de sujet
        </Link>
      </>
    );
  }

  const { videoId } = lesson.content;
  // A video removed since then is simply left out.
  const details = videoId ? await videoDetails(videoId) : null;
  return (
    <WordLookupProvider enabled={!repository.isDemo}>
      {repository.isDemo && <DemoNotice>Mode démonstration : les mots ne se touchent pas et rien n’est enregistré.</DemoNotice>}
      <LessonView lesson={lesson} video={videoId && details ? { id: videoId, ...details } : null} canSave={!repository.isDemo} />
    </WordLookupProvider>
  );
}
