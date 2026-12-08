import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { PinyinCheck } from "@/components/pinyin/pinyin-check";
import { readAlphabetDraftPolicy } from "@/lib/alphabets/policy";
import { getRepository, getToday, requirePreferences } from "@/lib/data/repository";
import { buildPinyinCheck } from "@/lib/domain/pinyin";
import { visiblePinyinCourse } from "@/lib/pinyin";
import { languageSchema } from "@/lib/schemas/common";

export const metadata: Metadata = { title: "Test de pinyin" };

export default async function PinyinCheckPage({ params }: { params: Promise<{ langue: string }> }) {
  await connection(); // depends on today's date
  const { langue } = await params;
  const repo = await getRepository();
  const preferences = await requirePreferences();
  const language = languageSchema.safeParse(langue);
  if (!language.success || !preferences.goals.some((g) => g.language === language.data)) notFound();
  const course = visiblePinyinCourse(language.data, readAlphabetDraftPolicy());
  if (!course) notFound();

  const today = await getToday();
  // The seed fixes the check for the day; the server rebuilds it to grade the answers.
  return (
    <PinyinCheck
      exercises={buildPinyinCheck(course, `check:${today}`)}
      day={today}
      language={language.data}
      firstGroupId={course.groups[0].id}
      persist={!repo.isDemo}
    />
  );
}
