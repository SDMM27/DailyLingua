import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { PinyinGroupView } from "@/components/pinyin/pinyin-group-view";
import { readAlphabetDraftPolicy } from "@/lib/alphabets/policy";
import { getRepository, getToday, requirePreferences } from "@/lib/data/repository";
import { buildPinyinExercises } from "@/lib/domain/pinyin";
import { findVisiblePinyinGroup } from "@/lib/pinyin";
import { unitNumber } from "@/lib/units";
import { nextPathUnit } from "@/lib/units/path";

type Params = Promise<{ langue: string; groupe: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { langue, groupe } = await params;
  const found = findVisiblePinyinGroup(groupe, readAlphabetDraftPolicy());
  return { title: found && found.course.language === langue ? found.group.title : "Pinyin" };
}

export default async function PinyinGroupPage({ params }: { params: Params }) {
  await connection(); // depends on today's date
  const { langue, groupe } = await params;
  const found = findVisiblePinyinGroup(groupe, readAlphabetDraftPolicy());
  if (!found || found.course.language !== langue) notFound();

  const repo = await getRepository();
  const [today, cards] = await Promise.all([getToday(), repo.listAlphabetCards()]);
  const { course, group } = found;
  const language = course.language;

  // Where to go once the group is passed: the next group not learned yet, else (the course is then
  // complete) the beginner path, else the home page.
  const position = course.groups.findIndex((g) => g.id === group.id);
  const nextGroup = [...course.groups.slice(position + 1), ...course.groups.slice(0, position)].find((g) => !cards.some((c) => c.groupId === g.id));
  let next: { href: string; label: string } = { href: "/", label: "Retour à l’accueil" };
  if (nextGroup) {
    next = { href: `/pinyin/${language}/${nextGroup.id}`, label: `Groupe suivant : ${nextGroup.title.toLowerCase()}` };
  } else if (!repo.isDemo) {
    const goal = (await requirePreferences()).goals.find((g) => g.language === language);
    const unit = goal ? nextPathUnit(goal, await repo.listUnitProgress()) : null;
    if (unit) {
      next = { href: `/parcours/${language}/${unit.unit.id}`, label: `${unit.started ? "Continuer" : "Commencer"} l’unité ${unitNumber(unit.unit)}` };
    }
  }

  // Only this group reaches the browser, never the whole course. The seed fixes the run for the day.
  return (
    <PinyinGroupView
      group={{ id: group.id, title: group.title, summary: group.summary, notes: group.notes, tip: group.tip }}
      exercises={buildPinyinExercises(course, group.id, `${group.id}:${today}`)}
      language={language}
      card={cards.find((c) => c.groupId === group.id)}
      today={today}
      persist={!repo.isDemo}
      draft={course.reviewedOn === null}
      position={{ number: position + 1, count: course.groups.length }}
      next={next}
    />
  );
}
