import { CEFR_LEVELS } from "@/lib/schemas/common";
import { PLACEMENT_BANK_ITEMS_PER_LEVEL, PLACEMENT_GAP, placementBankSchema, type PlacementItem } from "@/lib/schemas/placement";

/**
 * Problems of a placement bank against the mechanical authoring rules (AUTHORING.md); empty when
 * the bank is valid. Shared by the unit test and `npm run placement:check`. A bank is a flat list
 * of 60 questions, ids `<code>-<level>-<n>`.
 */
export function checkPlacementBank(code: string, raw: unknown): string[] {
  const parsed = placementBankSchema.safeParse(raw);
  if (!parsed.success) {
    return parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`);
  }
  const bank = parsed.data;
  const problems: string[] = [];
  if (bank.language !== code) problems.push(`language is ${bank.language}, expected ${code}`);

  const ids = new Set<string>();
  const pattern = new RegExp(`^${code}-(a1|a2|b1|b2|c1|c2)-([1-9]|10)$`);
  bank.items.forEach((item, index) => {
    const match = pattern.exec(item.id);
    if (!match) {
      problems.push(`items[${index}] id ${item.id}, expected ${code}-<level>-<1 to ${PLACEMENT_BANK_ITEMS_PER_LEVEL}>`);
    } else if (match[1] !== item.level.toLowerCase()) {
      problems.push(`items[${index}] id ${item.id} does not match its level ${item.level}`);
    }
    if (ids.has(item.id)) problems.push(`duplicate id ${item.id}`);
    ids.add(item.id);
    problems.push(...gapProblem(item));
    const normalized = item.options.map((option) => option.normalize("NFC").trim().replace(/\s+/g, " ").toLocaleLowerCase());
    if (new Set(normalized).size !== normalized.length) problems.push(`${item.id}: two options are the same (ignoring case and spaces)`);
  });
  if (!FORM_CUE_KNOWN_DEBT.includes(code)) problems.push(...formCueProblems(bank.items));
  // The schema checked the counts and the answer positions; ids must also cover 1..10 per level.
  for (const level of CEFR_LEVELS) {
    const numbers = new Set(bank.items.filter((i) => i.level === level).map((i) => i.id.split("-").at(-1)));
    if (numbers.size !== PLACEMENT_BANK_ITEMS_PER_LEVEL) problems.push(`${level}: ids must be numbered 1 to ${PLACEMENT_BANK_ITEMS_PER_LEVEL}`);
  }
  return problems;
}

function gapProblem(item: PlacementItem): string[] {
  return item.skill !== "reading" && item.prompt.split(PLACEMENT_GAP).length !== 2
    ? [`${item.id}: the prompt must contain the gap ${PLACEMENT_GAP} exactly once`]
    : [];
}

/** Highest share of questions whose right answer is the only longest option (chance is about 25 %). */
export const PLACEMENT_MAX_LONE_LONGEST_SHARE = 0.3;

/**
 * Banks not yet rewritten against form cues (measured 2026-12-04: in reading, the right answer is the only longest
 * option in 44 to 67 % of the questions). Remove a code once its bank is rewritten; a new bank is checked.
 */
export const FORM_CUE_KNOWN_DEBT: readonly string[] = ["es", "de", "en", "pt", "nl", "sv", "pl", "cs", "uk", "ro", "el", "tr", "ar", "zh", "ja", "ko", "id"];

/** True when the right answer is strictly longer than every other option (trimmed, in code points). */
export function isLoneLongestAnswer(item: Pick<PlacementItem, "options" | "answer">): boolean {
  const lengths = item.options.map((option) => [...option.trim()].length);
  const answerLength = lengths[item.answer] ?? 0;
  return lengths.every((length, index) => index === item.answer || length < answerLength);
}

/** Share (0 to 1) of the given questions whose right answer is the only longest option. */
export function loneLongestShare(items: readonly Pick<PlacementItem, "options" | "answer">[]): number {
  return items.length === 0 ? 0 : items.filter(isLoneLongestAnswer).length / items.length;
}

/** A learner who always picks the longest option must not beat the test (ported from the rewrite, PR #94). */
function formCueProblems(items: readonly PlacementItem[]): string[] {
  const scopes: [string, readonly PlacementItem[]][] = [
    ["the bank", items],
    ["the reading questions", items.filter((item) => item.skill === "reading")],
  ];
  return scopes.flatMap(([label, scope]) => {
    const share = loneLongestShare(scope);
    return share > PLACEMENT_MAX_LONE_LONGEST_SHARE
      ? [`in ${label}, the right answer is the only longest option in ${Math.round(share * 100)} % of the questions (max ${PLACEMENT_MAX_LONE_LONGEST_SHARE * 100} %)`]
      : [];
  });
}
