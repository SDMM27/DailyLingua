import type { DateKey } from "@/lib/schemas/common";
import { TOPICS, type Topic } from "@/lib/schemas/preferences";
import { diffInDays } from "./dates";

/** Any fixed Monday: only the number of weeks since then matters. */
const ROTATION_START: DateKey = "2026-01-05";

/** A content about politics, when politics is not one of the learner's domains. */
export function isUnwantedPolitics(topics: readonly Topic[], interests: readonly Topic[]): boolean {
  return topics.includes("politique") && !interests.includes("politique");
}

/**
 * The domain of the week of `date`, Monday to Sunday: staying on one subject brings the same words back, and
 * each of the learner's domains gets its turn, so that the ones the press publishes most do not always win.
 */
export function topicOfTheWeek(interests: readonly Topic[], date: DateKey): Topic | undefined {
  const ordered = TOPICS.filter((t) => interests.includes(t));
  if (ordered.length === 0) return undefined;
  const week = Math.floor(diffInDays(ROTATION_START, date) / 7);
  return ordered[((week % ordered.length) + ordered.length) % ordered.length];
}

/** The subject of the week of `date`: the one the learner chose, or else the next of their domains (« Surprends-moi »). */
export function subjectOfWeek(chosen: Topic | null | undefined, interests: readonly Topic[], date: DateKey): Topic | undefined {
  return chosen ?? topicOfTheWeek(interests, date);
}

/**
 * Keeps `limit` items, in their order, without letting one domain fill the list: a third of it at
 * most per main domain, an eighth for politics when the learner did not choose it. When that leaves
 * room, the items set aside fill it, unwanted politics last.
 */
export function balanceTopics<T extends { topics: readonly Topic[] }>(
  items: readonly T[],
  limit: number,
  interests: readonly Topic[],
): T[] {
  const kept = new Set<T>();
  const counts = new Map<string, number>();
  const unwanted = (item: T) => isUnwantedPolitics(item.topics, interests);
  for (const item of items) {
    if (kept.size >= limit) break;
    // A political article often lists another domain first: it still counts as politics.
    const main = item.topics.includes("politique") ? "politique" : (item.topics[0] ?? "");
    const cap = unwanted(item) ? Math.floor(limit / 8) : Math.ceil(limit / 3);
    const count = counts.get(main) ?? 0;
    if (count >= cap) continue;
    counts.set(main, count + 1);
    kept.add(item);
  }
  for (const pass of [false, true]) {
    for (const item of items) {
      if (kept.size >= limit) break;
      if (unwanted(item) === pass) kept.add(item);
    }
  }
  return items.filter((item) => kept.has(item));
}
