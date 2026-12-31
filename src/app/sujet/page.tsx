import type { Metadata } from "next";
import type { Route } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { WeekTopicChoice } from "@/components/mission/week-topic-choice";
import { pathHref } from "@/components/mission/quest-frame";
import { loadDayQuests, nextSubjectHref, questHref } from "@/components/path/day-quests";
import { getRepository, getToday, requirePreferences } from "@/lib/data/repository";
import { languageInfo } from "@/lib/domain/languages";

export const metadata: Metadata = { title: "Sujet de la semaine" };

/**
 * « De quoi as-tu envie cette semaine ? » in one language (`langue`). `pour`: the language of the quest the learner
 * was going to, when the subject is asked on the way.
 */
export default async function SubjectPage({ searchParams }: { searchParams: Promise<{ langue?: string; pour?: string }> }) {
  await connection(); // depends on this week
  const { langue, pour } = await searchParams;
  const repo = await getRepository();
  const [preferences, today] = await Promise.all([requirePreferences(), getToday()]);
  const quests = await loadDayQuests(repo, preferences, today);
  const quest = quests.find((q) => q.goal.language === langue);
  if (!quest?.subject.canChange) redirect(quest ? pathHref(quest.goal.language) : "/");
  const { language, topics } = quest.goal;

  // Asked on the way to a quest: the other languages written with it are asked too, then the quest opens.
  const target = quests.find((q) => q.goal.language === pour && q.worked && !q.row)?.goal.language;
  const next = target ? (nextSubjectHref(quests, target, [language]) ?? questHref(target)) : pathHref(language);
  return (
    <WeekTopicChoice
      key={language}
      language={language}
      languageName={quests.length > 1 ? languageInfo(language).nameFr.toLowerCase() : undefined}
      interests={topics}
      current={quest.subject.chosen === undefined ? (quest.subject.topic ?? null) : quest.subject.chosen}
      next={next as Route}
      back={target && target !== language ? (`/sujet?langue=${target}&pour=${target}` as Route) : undefined}
      skip={(target ? `${questHref(target)}&sujet=plus-tard` : pathHref(language)) as Route}
      questReady={quest.worked && (quest.session !== null || quest.leftOut)}
    />
  );
}
