import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { CheckIcon } from "@/components/icons";
import { loadPathRows } from "@/components/mission/path-mission";
import { accentVars } from "@/components/ui/language-style";
import { PageHeader } from "@/components/ui/primitives";
import { getRepository, getToday, requirePreferences } from "@/lib/data/repository";
import { isoWeekday } from "@/lib/domain/dates";
import { topicLabel } from "@/lib/domain/labels";
import { languageInfo } from "@/lib/domain/languages";
import { topicOfTheWeek } from "@/lib/domain/topic-mix";
import { describeAct, weekStep } from "@/lib/domain/week-plan";
import { CUSTOM_LESSON_LEVELS } from "@/lib/schemas/custom-lesson";

export const metadata: Metadata = { title: "Ta semaine" };

export default async function WeekPage() {
  await connection(); // depends on today's date
  const repo = await getRepository();
  const [preferences, today, studyDates] = await Promise.all([requirePreferences(), getToday(), repo.getStudyDates()]);
  // A language on the beginner path follows its units, not a weekly subject.
  const onPath = new Set((await loadPathRows(repo, preferences.goals)).map((row) => row.language));
  const goals = preferences.goals.filter((goal) => !onPath.has(goal.language));
  return (
    <div className="voyage">
      <PageHeader eyebrow="Ton programme" title="Ta semaine">
        Un seul sujet par semaine, vu sous plusieurs angles : les mêmes mots reviennent, et tu les retiens. Si tu manques un jour, la suite t’attend.
      </PageHeader>
      {goals.length === 0 && (
        <p className="text-[15px] leading-relaxed text-ink-soft">
          Pour l’instant, tu avances leçon par leçon.{" "}
          <Link href="/chemin" className="font-semibold text-ink underline underline-offset-4">
            Voir ton chemin
          </Link>
        </p>
      )}
      {goals.map((goal) => {
        const { acts, position } = weekStep(goal.days, studyDates, today);
        const topic = topicOfTheWeek(goal.topics, today);
        const worked = goal.days.includes(isoWeekday(today));
        const ownLesson = repo.canCreateLessons && !repo.isGuest && CUSTOM_LESSON_LEVELS.includes(goal.level);
        return (
          <section key={goal.language} style={accentVars(goal.language)} className="mb-12">
            <p className="text-sm font-semibold text-ink-soft">{languageInfo(goal.language).nameFr}</p>
            <h2 className="mt-0.5 font-serif text-2xl font-semibold">{topic ? topicLabel(topic) : "Tous les sujets"}</h2>
            <ol className="mt-5">
              {acts.map((act, i) => {
                const done = i < position;
                const current = i === position;
                const { title, text } = describeAct(act, goal.level, ownLesson);
                return (
                  <li key={act} aria-current={current ? "step" : undefined} className="flex gap-4 pb-6 last:pb-0">
                    <span
                      className={`grid size-8 shrink-0 place-items-center rounded-full border text-sm font-semibold ${
                        done ? "border-transparent bg-surface-sunk text-ink-soft" : current ? "border-transparent bg-[color-mix(in_srgb,var(--accent)_88%,var(--ink))] text-paper" : "border-line text-ink-soft"
                      }`}
                    >
                      {done ? <CheckIcon width={16} height={16} aria-label="Fait" /> : i + 1}
                    </span>
                    <span className="min-w-0 pt-0.5">
                      <span className={`block font-semibold ${done ? "text-ink-soft" : ""}`}>
                        {title}
                        {current && <span className="ml-2 text-sm font-normal text-ink-soft">{worked ? "aujourd’hui" : "la prochaine fois"}</span>}
                      </span>
                      <span className="mt-0.5 block text-[15px] leading-snug text-ink-soft">{text}</span>
                    </span>
                  </li>
                );
              })}
            </ol>
          </section>
        );
      })}
    </div>
  );
}
