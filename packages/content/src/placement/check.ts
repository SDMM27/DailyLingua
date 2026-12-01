import type { PlacementBank, PlacementItem } from "@dailylingua/schemas";

/**
 * Form cues of a placement bank, beyond what `placementBankSchema` checks: a learner who always picks
 * the longest option must not beat the test. Measured 2026-12-01 on the first banks: the right answer
 * was the only longest option in 56 % (it) and 72 % (ru) of the reading questions.
 */

/** Highest share of questions whose right answer is the only longest option (chance is about 25 %). */
export const PLACEMENT_MAX_LONE_LONGEST_SHARE = 0.3;

function normalize(option: string): string {
  return option.normalize("NFC").trim().replace(/\s+/g, " ").toLocaleLowerCase();
}

/** True when the right answer is strictly longer than every other option (trimmed, in code points). */
export function isLoneLongestAnswer(item: Pick<PlacementItem, "options" | "answer">): boolean {
  const lengths = item.options.map((option) => [...option.trim()].length);
  const answerLength = lengths[item.answer] ?? 0;
  return lengths.every((length, index) => index === item.answer || length < answerLength);
}

/** Share (0 to 1) of the given questions whose right answer is the only longest option. */
export function loneLongestShare(items: readonly Pick<PlacementItem, "options" | "answer">[]): number {
  if (items.length === 0) return 0;
  return items.filter(isLoneLongestAnswer).length / items.length;
}

export type PlacementBankViolation = { itemId?: string; message: string };

export function checkPlacementBank(bank: PlacementBank): PlacementBankViolation[] {
  const violations: PlacementBankViolation[] = [];
  for (const item of bank.items) {
    const normalized = item.options.map(normalize);
    if (new Set(normalized).size !== normalized.length) {
      violations.push({ itemId: item.id, message: "two options are the same (ignoring case and spaces)" });
    }
  }
  const scopes: [string, PlacementItem[]][] = [
    ["the bank", bank.items],
    ["the reading questions", bank.items.filter((item) => item.skill === "reading")],
  ];
  for (const [label, items] of scopes) {
    const share = loneLongestShare(items);
    if (share > PLACEMENT_MAX_LONE_LONGEST_SHARE) {
      violations.push({
        message: `in ${label}, the right answer is the only longest option in ${Math.round(share * 100)} % of the questions (max ${PLACEMENT_MAX_LONE_LONGEST_SHARE * 100} %)`,
      });
    }
  }
  return violations;
}
