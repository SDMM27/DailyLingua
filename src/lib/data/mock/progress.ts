import { addDays } from "@/lib/domain/dates";
import type { ProgressFacts } from "@/lib/domain/progress";
import type { DateKey } from "@/lib/schemas/common";

/** A few weeks of plausible activity in the demo (Russian and Italian, like the demo preferences). */
export function buildMockProgressFacts(today: DateKey, timeZone: string): ProgressFacts {
  const at = (daysAgo: number) => `${addDays(today, -daysAgo)}T09:00:00Z`;
  const daysAgo = [0, 1, 3, 4, 6, 8, 10, 13, 15, 20];
  return {
    timeZone,
    activities: daysAgo.flatMap((d, i) =>
      (["reading", "comprehension", "writing"] as const).map((kind, k) => ({
        language: i % 3 === 0 ? ("it" as const) : ("ru" as const),
        kind,
        sessionId: `demo-${i}`,
        minutes: [10, 5, 8][k],
        completedAt: at(d),
      })),
    ),
    reviews: daysAgo.flatMap((d) => Array.from({ length: 4 }, () => ({ language: "ru" as const, at: at(d) }))),
    words: daysAgo.map((d) => ({ language: "ru" as const, addedOn: addDays(today, -d) })),
    productions: [{ language: "ru", at: at(3) }],
  };
}
