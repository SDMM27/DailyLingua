import Link from "next/link";
import { topicLabel } from "@/lib/domain/labels";
import { topicOfTheWeek } from "@/lib/domain/topic-mix";
import { weekStep } from "@/lib/domain/week-plan";
import type { DateKey } from "@/lib/schemas/common";
import type { LanguageGoal } from "@/lib/schemas/preferences";

/** Where the learner is in the week of one language, on the picture of the day. */
export function WeekChip({ goal, studyDates, today }: { goal: Pick<LanguageGoal, "days" | "topics">; studyDates: readonly DateKey[]; today: DateKey }) {
  const { acts, position } = weekStep(goal.days, studyDates, today);
  const topic = topicOfTheWeek(goal.topics, today);
  return (
    <Link href="/semaine" className="absolute bottom-3 left-4 inline-flex min-h-11 items-center rounded-full bg-paper px-4 text-sm font-semibold sm:left-3">
      <span>
        Jour {position + 1} sur {acts.length}
        {topic && <span className="font-normal text-ink-soft"> · {topicLabel(topic)}</span>}
      </span>
    </Link>
  );
}
