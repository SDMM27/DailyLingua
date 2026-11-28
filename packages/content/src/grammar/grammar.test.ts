import { grammarCourseSchema, type GrammarPoint } from "@dailylingua/schemas";
import { describe, expect, it } from "vitest";
import { GRAMMAR_POINT_IDS } from "../grammar-points";
import {
  findVisibleGrammarPoint,
  grammarCourseOf,
  grammarReviewStatus,
  grammarSheetPassed,
  isGrammarPointVisible,
  itCourse,
  itCurriculum,
  ruCourse,
  ruCurriculum,
  visibleGrammarPoints,
} from ".";

describe.each([
  ["ru", ruCourse, ruCurriculum],
  ["it", itCourse, itCurriculum],
] as const)("%s grammar course", (language, course, curriculum) => {
  it("is valid and is the course of its language", () => {
    expect(grammarCourseSchema.safeParse(course).success).toBe(true);
    expect(course.language).toBe(language);
    expect(grammarCourseOf(language)).toBe(course);
  });

  it("follows the curriculum, in order, with unique ids", () => {
    expect(course.points.map((point) => point.id)).toEqual(curriculum.map((entry) => entry.id));
    expect(course.points.map((point) => point.level)).toEqual(curriculum.map((entry) => entry.level));
  });

  it("starts with the A1 points the units may reference", () => {
    const a1 = course.points.filter((point) => point.level === "A1").map((point) => point.id);
    expect(a1).toEqual(GRAMMAR_POINT_IDS[language]);
  });

  it("keeps the review status of every point", () => {
    for (const point of course.points) expect(grammarReviewStatus(point)).not.toBe("draft");
  });
});

describe("grammar visibility", () => {
  const base = ruCourse.points[0] as GrammarPoint;
  const draft: GrammarPoint = { ...base, reviewedOn: null, aiReview: undefined };
  const native: GrammarPoint = { ...base, reviewedOn: "2026-11-01", aiReview: undefined };

  it("ranks the review states", () => {
    expect(grammarReviewStatus(draft)).toBe("draft");
    expect(grammarReviewStatus(native)).toBe("native");
    expect(grammarReviewStatus({ ...native, aiReview: base.aiReview })).toBe("native");
  });

  it("hides the drafts under the 'hide' policy only", () => {
    expect(isGrammarPointVisible(draft, "hide")).toBe(false);
    expect(isGrammarPointVisible(draft, "show")).toBe(true);
    expect(isGrammarPointVisible(native, "hide")).toBe(true);
  });

  it("finds a visible point of its own language only", () => {
    expect(findVisibleGrammarPoint("ru", "ru-a1-gender", "hide")?.id).toBe("ru-a1-gender");
    expect(findVisibleGrammarPoint("it", "ru-a1-gender", "hide")).toBeUndefined();
    expect(findVisibleGrammarPoint("ru", "nope", "show")).toBeUndefined();
    expect(visibleGrammarPoints("fr", "show")).toEqual([]);
  });
});

describe("grammarSheetPassed", () => {
  it("needs at least 60 % right answers", () => {
    expect(grammarSheetPassed(3, 5)).toBe(true);
    expect(grammarSheetPassed(2, 5)).toBe(false);
    expect(grammarSheetPassed(2, 3)).toBe(true);
    expect(grammarSheetPassed(1, 3)).toBe(false);
    expect(grammarSheetPassed(0, 0)).toBe(false);
  });
});
