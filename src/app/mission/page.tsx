import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { GuestTrialBanner } from "@/components/auth/guest-trial-banner";
import { TrialOverCard } from "@/components/auth/trial-over-card";
import { RestDayCard } from "@/components/mission/rest-day-card";
import { MissionPreparing } from "@/components/mission/mission-preparing";
import { MissionView } from "@/components/mission/mission-view";
import { PathMission, loadPathRows } from "@/components/mission/path-mission";
import { ContentItem } from "@/components/reading/content-item";
import { Card, PageHeader } from "@/components/ui/primitives";
import { getRepository, getToday, requirePreferences } from "@/lib/data/repository";
import { readPicks } from "@/lib/domain/content-pick";
import { formatLongDate } from "@/lib/domain/dates";
import { wantedLevels } from "@/lib/domain/levels";
import { balanceTopics } from "@/lib/domain/topic-mix";
import { goalsForDate } from "@/lib/domain/schedule";
import { dueToday } from "@/lib/domain/spaced-repetition";
import { checkBudget } from "@/lib/domain/time-budget";
import { recallTarget } from "@/lib/generation/plan-activities";
import type { Language } from "@/lib/schemas/common";
import type { Topic } from "@/lib/schemas/preferences";
import { SPEECH_LIMITS } from "@/lib/schemas/speech";
import type { VocabularyItem } from "@/lib/schemas/vocabulary";

export const metadata: Metadata = { title: "Mission du jour" };
// Preparing the mission (server action called from this page) can wait for the language model.
export const maxDuration = 120;
/** Extra contents per language in « Pour aller plus loin ». */
const FURTHER_CONTENTS = 3;
/** Contents read to choose them from. */
const FURTHER_POOL = 30;

export default async function MissionPage({ searchParams }: { searchParams: Promise<{ contenu?: string | string[]; direct?: string }> }) {
  await connection();
  const repo = await getRepository();
  const preferences = await requirePreferences();
  const today = await getToday();
  const mission = await repo.getMission(today);
  const guestTrial = await repo.getGuestTrial();
  const requests = await repo.listMissionRequests();
  // Languages on the beginner path work on their unit; with only those today, there is nothing to write.
  const pathRows = await loadPathRows(repo, goalsForDate(preferences.goals, today));
  const pathOnly = pathRows.length > 0 && pathRows.length === goalsForDate(preferences.goals, today).length;
  const pathBlock = pathRows.length > 0 && (
    <div className="mb-6">
      <PathMission rows={pathRows} primary={pathOnly} />
    </div>
  );
  const trialBanner = guestTrial && (
    <div className="mb-6">
      <GuestTrialBanner trial={guestTrial} startedToday={mission !== null} />
    </div>
  );

  if (!mission && !repo.isDemo) {
    // A rest day has no mission to prepare (the server would answer "rest-day" anyway).
    const restDay = goalsForDate(preferences.goals, today).length === 0;
    const blocked = restDay || pathOnly || (guestTrial && !guestTrial.canStartToday);
    // `contenu`: the contents picked in the reading list (« Travailler sur ce contenu »).
    const { contenu, direct } = await searchParams;
    const picks = readPicks(contenu);
    // The contents to choose from; when they cannot be read, the mission is prepared without asking.
    const proposals = blocked
      ? []
      : await repo.listContentChoices(picks).catch((error: unknown) => {
          console.warn("mission: no content choices:", error);
          return [];
        });
    const isProposed = (id: string) => proposals.some((p) => p.options.some((o) => o.id === id));
    const lastPick = picks.at(-1);
    const pickMissing = lastPick !== undefined && !isProposed(lastPick);
    return (
      <>
        <PageHeader eyebrow={formatLongDate(today)} title="Mission du jour" />
        {trialBanner}
        {pathBlock}
        {restDay ? <RestDayCard homeLink /> : pathOnly ? null : blocked ? <TrialOverCard /> : <MissionPreparing key={picks.join()} proposals={proposals} pickMissing={pickMissing} autoStart={direct === "1" && picks.length > 0 && picks.every(isProposed)} />}
      </>
    );
  }

  if (!mission) {
    return (
      <>
        <PageHeader eyebrow={formatLongDate(today)} title="Mission du jour" />
        <Card>
          <p className="font-serif text-lg">La mission de ce matin n’est pas encore prête.</p>
          <p className="mt-2 text-sm text-ink-soft">
            En attendant, tu peux faire tes{" "}
            <Link href="/vocabulaire" className="font-medium underline underline-offset-4">
              révisions de vocabulaire
            </Link>
            .
          </p>
        </Card>
      </>
    );
  }

  const budget = checkBudget(mission);
  // The domains asked for today: a session whose content has none of them says so.
  const requestedTopics: Partial<Record<Language, Topic>> = {};
  for (const request of requests) if (request.date === today) requestedTopics[request.language] = request.topic;
  // Words due today per language: the quiz block, and the reviews left for « Pour aller plus loin ».
  const dueWords: Partial<Record<Language, VocabularyItem[]>> = {};
  const [items, lists] = await Promise.all([repo.listVocabulary(), repo.listVocabularyLists()]);
  for (const item of dueToday(items, today, lists)) (dueWords[item.language] ??= []).push(item);
  const reviewsLeft: Partial<Record<Language, number>> = {};
  for (const session of mission.sessions) {
    const recall = session.activities.find((a) => a.kind === "recall");
    const quizzed = recall ? recallTarget(recall.estimatedMinutes) : 0;
    reviewsLeft[session.language] = Math.max(0, (dueWords[session.language]?.length ?? 0) - quizzed);
  }
  // More contents at the learner's level (as on /lire), the mission's own ones left out.
  const inMission = new Set(mission.sessions.map((s) => s.content.url));
  const now = new Date();
  const furtherContents: Partial<Record<Language, ReactNode>> = {};
  await Promise.all(
    mission.sessions.map(async (session) => {
      const goal = preferences.goals.find((g) => g.language === session.language);
      if (!goal) return;
      const levels = wantedLevels(goal.level, preferences.difficulty);
      // The learner's domains first, then anything; more than needed, to vary the domains.
      const [inTopics, newest] = await Promise.all([
        repo.listContents([session.language], FURTHER_POOL, { levels, topics: goal.topics }),
        repo.listContents([session.language], FURTHER_POOL, { levels }),
      ]);
      const found = [...new Map([...inTopics, ...newest].map((c) => [c.url, c])).values()];
      const picked = balanceTopics(found.filter((c) => !inMission.has(c.url)), FURTHER_CONTENTS, goal.topics);
      if (picked.length === 0) return;
      furtherContents[session.language] = (
        <div>
          {picked.map((item) => (
            <ContentItem key={item.id} item={item} now={now} timeZone={preferences.timeZone} />
          ))}
        </div>
      );
    }),
  );
  const header = (
    <>
      <PageHeader eyebrow={formatLongDate(today)} title="Mission du jour">
        {budget.plannedMinutes} minutes, {mission.sessions.length} langue{mission.sessions.length > 1 ? "s" : ""}.
        Lis ou écoute le contenu original, puis coche chaque étape terminée.
        {!budget.withinBudget && (
          <span className="mt-1 block text-danger">
            Cette mission dépasse ton budget de {budget.overByMinutes} min.
          </span>
        )}
        {mission.exerciseSource && (
          <span className="mt-1 block text-[13px] text-muted">
            {mission.exerciseSource === "ai"
              ? "Exercices rédigés par une IA à partir du titre et de l’accroche : ils peuvent contenir des erreurs."
              : "Exercices simplifiés : la rédaction par IA n’était pas disponible aujourd’hui."}
          </span>
        )}
      </PageHeader>
      {trialBanner}
      {pathBlock}
    </>
  );
  return (
    <MissionView
      mission={mission}
      progress={await repo.getMissionProgress(mission)}
      persist={!repo.isDemo}
      canReviewWriting={repo.canReviewWriting}
      requestedTopics={requestedTopics}
      dueWords={dueWords}
      today={today}
      header={header}
      furtherContents={furtherContents}
      reviewsLeft={reviewsLeft}
      musicStyles={preferences.musicStyles}
      levels={Object.fromEntries(preferences.goals.map((g) => [g.language, g.level]))}
      speech={{
        consent: preferences.speechConsent,
        maxSeconds: Object.fromEntries(
          preferences.goals.map((g) => [g.language, SPEECH_LIMITS.maxSeconds[g.productionLevel ?? g.level]]),
        ),
      }}
    />
  );
}
