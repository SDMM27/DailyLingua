import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { PinyinView } from "@/components/pinyin/pinyin-view";
import { PageHeader } from "@/components/ui/primitives";
import { readAlphabetDraftPolicy } from "@/lib/alphabets/policy";
import { getRepository, getToday, requirePreferences } from "@/lib/data/repository";
import { pinyinLanguages, visiblePinyinCourse } from "@/lib/pinyin";
import { languageSchema } from "@/lib/schemas/common";

export const metadata: Metadata = { title: "Pinyin et tons" };

export default async function PinyinPage({ searchParams }: { searchParams: Promise<{ langue?: string }> }) {
  await connection(); // depends on today's date
  const repo = await getRepository();
  const preferences = await requirePreferences();
  const today = await getToday();
  const [{ langue }, cards] = await Promise.all([searchParams, repo.listAlphabetCards()]);

  const policy = readAlphabetDraftPolicy();
  // The languages the user studies that have a visible pinyin course.
  const studied = preferences.goals.map((g) => g.language).filter((l) => pinyinLanguages().includes(l) && visiblePinyinCourse(l, policy));
  const parsed = languageSchema.safeParse(langue);
  const language = parsed.success && studied.includes(parsed.data) ? parsed.data : studied[0];
  const course = language ? visiblePinyinCourse(language, policy) : undefined;

  if (!language || !course) {
    return (
      <>
        <PageHeader eyebrow="Pinyin" title="Pinyin et tons" />
        <p className="py-8 text-center text-sm text-muted">
          Aucune de tes langues n’a encore de pinyin à apprendre ici.{" "}
          <Link href="/" className="font-medium text-ink underline underline-offset-2">
            Retour à l’accueil
          </Link>
        </p>
      </>
    );
  }

  return (
    <PinyinView
      userLanguages={studied}
      language={language}
      groups={course.groups.map(({ id, title, summary }) => ({ id, title, summary }))}
      draft={course.reviewedOn === null}
      cards={cards.filter((c) => c.language === language)}
      today={today}
    />
  );
}
