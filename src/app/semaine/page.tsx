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
        Un seul sujet par semaine : les mêmes mots reviennent, et tu les retiens. Un jour manqué décale la suite, et un nouveau sujet commence chaque lundi.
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
        const { acts, position, complete } = weekStep(goal.days, studyDates, today);
        const topic = topicOfTheWeek(goal.topics, today);
        const worked = goal.days.includes(isoWeekday(today));
        // Today counts as soon as something was done, as it will tomorrow.
        const doneCount = complete ? acts.length : position + (worked && studyDates.includes(today) ? 1 : 0);
        const ownLesson = repo.canCreateLessons && !repo.isGuest && CUSTOM_LESSON_LEVELS.includes(goal.level);
        return (
          <section key={goal.language} style={accentVars(goal.language)} className="mb-12">
            <h2>
              <span className="block text-sm font-semibold text-ink-soft">{languageInfo(goal.language).nameFr}</span>{" "}
              <span className="mt-0.5 block font-serif text-2xl font-semibold">{topic ? topicLabel(topic) : "Tous les sujets"}</span>
            </h2>
            <ol className="mt-5">
              {acts.map((act, i) => {
                const done = i < doneCount;
                const current = i === position && !done;
                const { title, text } = describeAct(act, goal.level, { ownLesson, contentTypes: goal.contentTypes });
                return (
                  <li key={act} aria-current={current ? "step" : undefined} className="flex gap-4 pb-6 last:pb-0">
                    <span
                      className={`grid size-8 shrink-0 place-items-center rounded-full border text-sm font-semibold ${
                        done ? "border-transparent bg-surface-sunk text-ink-soft" : current ? "border-transparent bg-[color-mix(in_srgb,var(--accent)_88%,var(--ink))] text-paper" : "border-line text-ink-soft"
                      }`}
                    >
                      {done ? <CheckIcon width={16} height={16} /> : i + 1}
                    </span>
                    <span className="min-w-0 pt-0.5">
                      <span className={`block font-semibold ${done ? "text-ink-soft" : ""}`}>
                        {done && <span className="sr-only">Fait : </span>}
                        {title}{" "}
                        {current && <span className="text-sm font-normal text-ink-soft">{worked ? "aujourd’hui" : "la prochaine fois"}</span>}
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
