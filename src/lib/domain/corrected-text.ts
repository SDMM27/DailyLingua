import type { WritingCorrection } from "@/lib/schemas/writing-feedback";

export interface TextPart {
  text: string;
  /** Index of the correction applied here; absent for the learner's own words. */
  correction?: number;
}

/**
 * The learner's text with its corrections in place. Each passage replaces its first occurrence that
 * no other correction has taken; one that is not found in the text is left out (the model may have
 * copied it loosely): it is still explained with the others.
 */
export function correctedParts(body: string, corrections: readonly Pick<WritingCorrection, "original" | "corrected">[]): TextPart[] {
  const taken: { start: number; end: number; correction: number }[] = [];
  corrections.forEach(({ original }, correction) => {
    for (let start = body.indexOf(original); start >= 0; start = body.indexOf(original, start + 1)) {
      const end = start + original.length;
      if (taken.some((t) => start < t.end && end > t.start)) continue;
      taken.push({ start, end, correction });
      return;
    }
  });
  taken.sort((a, b) => a.start - b.start);

  const parts: TextPart[] = [];
  let from = 0;
  for (const { start, end, correction } of taken) {
    if (start > from) parts.push({ text: body.slice(from, start) });
    parts.push({ text: corrections[correction].corrected, correction });
    from = end;
  }
  if (from < body.length) parts.push({ text: body.slice(from) });
  return parts;
}
