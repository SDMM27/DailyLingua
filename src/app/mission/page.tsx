import type { Metadata } from "next";
import type { ReactNode } from "react";
import type { Route } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { TrialOverCard } from "@/components/auth/trial-over-card";
import { MissionPreparing } from "@/components/mission/mission-preparing";
import { pathHref } from "@/components/mission/quest-frame";
import { QuestNotice } from "@/components/mission/quest-notice";
import { QuestView } from "@/components/mission/quest-view";
import { RestDayCard } from "@/components/mission/rest-day-card";
import { loadDayQuests, nextQuestAfter, nextSubjectHref } from "@/components/path/day-quests";
import { rowHref } from "@/components/path/path-rows";
import { ContentItem } from "@/components/reading/content-item";
import { ACCENT_BUTTON } from "@/components/voyage/accent-button";
import { getRepository, getToday, requirePreferences, type DailyLinguaRepository } from "@/lib/data/repository";
import { readPicks } from "@/lib/domain/content-pick";
import { wantedLevels } from "@/lib/domain/levels";
import { balanceTopics } from "@/lib/domain/topic-mix";
import { recallTarget } from "@/lib/generation/plan-activities";
import type { Mission } from "@/lib/schemas/mission";
import type { LanguageGoal, Preferences } from "@/lib/schemas/preferences";
import { SPEECH_LIMITS } from "@/lib/schemas/speech";

export const metadata: Metadata = { title: "Quête du jour" };
// Preparing the quests (server action called from this page) can wait for the language model.
export const maxDuration = 120;
/** Extra contents in « Pour aller plus loin ». */
const FURTHER_CONTENTS = 3;
/** Contents read to choose them from. */
const FURTHER_POOL = 30;

/** The quest of the day in one language (`langue`), full screen. The quests of all the day's languages are written at once. */
export default async function QuestPage({
  searchParams,
}: {
  searchParams: Promise<{ langue?: string; contenu?: string | string[]; direct?: string; sujet?: string }>;
}) {
  await connection();
  const { langue, contenu, direct, sujet } = await searchParams;
  const repo = await getRepository();
  const [preferences, today] = await Promise.all([requirePreferences(), getToday()]);
  const [mission, guestTrial, quests] = await Promise.all([repo.getMission(today), repo.getGuestTrial(), loadDayQuests(repo, preferences, today)]);

  // `contenu`: the contents picked in the reading list (« Travailler sur ce contenu »).
  const picks = readPicks(contenu);
  const blocked = guestTrial !== null && !guestTrial.canStartToday;
  // The subject of the week comes before the contents, unless the learner comes with one.
  if (!mission && !blocked && picks.length === 0 && sujet !== "plus-tard") {
    const opened = quests.find((q) => q.goal.language === langue) ?? quests.find((q) => q.worked && !q.done && !q.row);
    const subjectHref = opened?.worked && !opened.row && nextSubjectHref(quests, opened.goal.language);
    if (subjectHref) redirect(subjectHref as Route);
  }
  // The contents to choose from; when they cannot be read, the quests are prepared without asking.
  const proposals =
    mission || repo.isDemo || blocked || !quests.some((q) => q.worked && !q.row)
      ? []
      : await repo.listContentChoices(picks).catch((error: unknown) => {
          console.warn("quest: no content choices:", error);
          return [];
        });
  const proposalOf = (id: string | undefined) => proposals.find((p) => p.options.some((o) => o.id === id));
  const lastPick = picks.at(-1);
  const quest =
    quests.find((q) => q.goal.language === langue) ??
    quests.find((q) => q.goal.language === proposalOf(lastPick)?.language) ??
    // Without a language in the address: the first quest left, one that has contents first.
    quests.find((q) => q.worked && !q.done && !q.row && !q.leftOut) ??
    quests.find((q) => q.worked && !q.done) ??
    quests.find((q) => q.session) ??
    quests.find((q) => q.worked) ??
    quests[0];
  const { goal, session, row, worked } = quest;
  const { language } = goal;

  if (session && mission) {
    const requests = await repo.listMissionRequests();
    const recall = session.activities.find((a) => a.kind === "recall");
    return (
      <QuestView
        key={session.id}
        session={session}
        progress={await repo.getMissionProgress(mission)}
        persist={!repo.isDemo}
        level={goal.level}
        today={today}
        exerciseSource={mission.exerciseSource}
        canReviewWriting={repo.canReviewWriting}
        requestedTopic={requests.findLast((r) => r.date === today && r.language === language)?.topic}
        dueWords={quest.dueWords}
        furtherContents={await furtherContents(repo, preferences, goal, mission)}
        reviewsLeft={Math.max(0, quest.dueWords.length - (recall ? recallTarget(recall.estimatedMinutes) : 0))}
        musicStyles={preferences.musicStyles}
        speech={{ consent: preferences.speechConsent, maxSeconds: SPEECH_LIMITS.maxSeconds[goal.productionLevel ?? goal.level] }}
        nextQuest={nextQuestAfter(quests, language)}
      />
    );
  }

  // A beginner works on their unit.
  if (row) redirect(rowHref(row) as Route);
  if (!worked) return <RestDayCard language={language} />;
  if (mission || repo.isDemo) {
    return (
      <QuestNotice
        language={language}
        title={mission ? "Pas de contenu à ton niveau aujourd’hui." : "Ta quête n’est pas encore prête."}
        action={
          <Link href={mission ? `/lire?langue=${language}` : pathHref(language)} className={ACCENT_BUTTON}>
            {mission ? "Explorer" : "Voir mon chemin"}
          </Link>
        }
      >
        {mission ? "Les nouveautés arrivent chaque jour." : "Reviens dans un instant."}
      </QuestNotice>
    );
  }
  if (blocked) return <TrialOverCard language={language} />;
  return (
    <MissionPreparing
      key={`${language}-${picks.join()}`}
      language={language}
      proposals={proposals}
      pickMissing={lastPick !== undefined && !proposalOf(lastPick)}
      autoStart={direct === "1" && picks.length > 0 && picks.every((id) => proposalOf(id))}
    />
  );
}

/** More contents at the learner's level (as on /lire), the day's own ones left out. */
async function furtherContents(repo: DailyLinguaRepository, preferences: Preferences, goal: LanguageGoal, mission: Mission): Promise<ReactNode> {
  const levels = wantedLevels(goal.level, preferences.difficulty);
  const inMission = new Set(mission.sessions.map((s) => s.content.url));
  // The learner's domains first, then anything; more than needed, to vary the domains.
  const [inTopics, newest] = await Promise.all([
    repo.listContents([goal.language], FURTHER_POOL, { levels, topics: goal.topics }),
    repo.listContents([goal.language], FURTHER_POOL, { levels }),
  ]);
  const found = [...new Map([...inTopics, ...newest].map((c) => [c.url, c])).values()];
  const picked = balanceTopics(found.filter((c) => !inMission.has(c.url)), FURTHER_CONTENTS, goal.topics);
  if (picked.length === 0) return undefined;
  const now = new Date();
  return (
    <div>
      {picked.map((item) => (
        <ContentItem key={item.id} item={item} now={now} timeZone={preferences.timeZone} />
      ))}
    </div>
  );
}
