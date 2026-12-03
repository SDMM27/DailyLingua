import type { Metadata } from "next";
import { connection } from "next/server";
import { ActivityPanel, EarlyHint, PathPanel, RewardsPanel } from "@/components/progress/panels";
import { LanguagePills, PROGRESS_TABS, ProgressTabs, type ProgressTab } from "@/components/progress/language-pills";
import { WeekSummary } from "@/components/progress/week-summary";
import { PageHeader } from "@/components/ui/primitives";
import { getRepository, requirePreferences } from "@/lib/data/repository";
import { languageProgress, type PathUnitFact } from "@/lib/domain/progress";
import { unitFinished } from "@/lib/domain/units";
import { unitNumber, unitsFor } from "@/lib/units";

export const metadata: Metadata = { title: "Progrès" };

export default async function ProgressPage({ searchParams }: { searchParams: Promise<{ onglet?: string; langue?: string }> }) {
  await connection();
  const params = await searchParams;
  const repo = await getRepository();
  const preferences = await requirePreferences();
  const [today, facts, unitProgress, tests, assessments] = await Promise.all([
    repo.getToday(),
    repo.getProgressData(),
    repo.listUnitProgress(),
    repo.listPlacementTests(),
    repo.listAssessments(),
  ]);

  const tab: ProgressTab["id"] = PROGRESS_TABS.find((t) => t.id === params.onglet)?.id ?? "parcours";
  const goal = preferences.goals.find((g) => g.language === params.langue) ?? preferences.goals[0];
  const language = goal.language;

  // The beginner path is an A1 thing; a learner who already started it keeps seeing it after a level change.
  const onPath = goal.level === "A1" || unitProgress.some((p) => p.unitId.startsWith(`${language}-`));
  const units = onPath ? unitsFor(language) : [];
  const unitFacts: PathUnitFact[] = units.map((unit) => {
    const progress = unitProgress.find((p) => p.unitId === unit.id) ?? null;
    return { id: unit.id, minutes: unit.minutes, finished: unitFinished(unit, progress), passedAt: progress?.passedAt ?? null };
  });
  const progress = languageProgress(facts, language, unitFacts, today);
  const nextUnit = units.find((_, i) => !unitFacts[i].finished);
  const confirmed = goal.level === "A1" && units.some((unit, i) => unit.kind === "assessment" && unitFacts[i].passedAt !== null);
  const evaluated =
    tests.some((t) => t.language === language && t.status === "completed") ||
    assessments.some((a) => a.language === language && a.status === "graded");
  const early = progress.xp === 0 && progress.practiceMinutes === 0 && progress.counts.words === 0;

  return (
    <div data-wide>
      <PageHeader eyebrow="Progrès" title="Ton parcours" />
      <LanguagePills
        languages={preferences.goals.map((g) => ({ language: g.language, level: g.level }))}
        active={language}
        tab={tab}
      />
      <div className="lg:grid lg:grid-cols-[420px_minmax(0,1fr)] lg:gap-16">
        <div className="mb-8 lg:sticky lg:top-24 lg:mb-0 lg:self-start">
          <WeekSummary
            language={language}
            week={progress.week}
            minutes={progress.weekMinutes}
            activeDays={progress.weekActiveDays}
          />
        </div>
        <div className="min-w-0">
          <ProgressTabs active={tab} language={language} />
          {early && <EarlyHint />}
          <div id="progress-panel" role="tabpanel" aria-labelledby={`tab-${tab}`}>
            {tab === "parcours" && (
              <PathPanel
                language={language}
                level={goal.level}
                evaluated={evaluated}
                confirmed={confirmed}
                unitsDone={progress.unitsDone}
                unitsTotal={units.length}
                next={
                  nextUnit
                    ? { href: `/parcours/${language}/${nextUnit.id}`, title: nextUnit.kind === "assessment" ? nextUnit.title.fr : `Unité ${unitNumber(nextUnit)} · ${nextUnit.title.fr}` }
                    : null
                }
              />
            )}
            {tab === "activite" && <ActivityPanel progress={progress} />}
            {tab === "recompenses" && <RewardsPanel progress={progress} language={language} />}
          </div>
        </div>
      </div>
    </div>
  );
}
