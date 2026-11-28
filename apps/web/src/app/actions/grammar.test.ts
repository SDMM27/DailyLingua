import { ruAlphabet } from "@dailylingua/content";
import { beforeEach, describe, expect, it, vi } from "vitest";

const getUser = vi.fn();
const listEnrollments = vi.fn();
const finishGrammarSheet = vi.fn();
const markLettersSeen = vi.fn();
const revalidatePath = vi.fn();

vi.mock("@/lib/supabase/server", () => ({ createSupabaseServerClient: async () => ({ auth: { getUser } }) }));
vi.mock("@dailylingua/data", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@dailylingua/data")>()),
  listEnrollments: (...args: unknown[]) => listEnrollments(...args),
  finishGrammarSheet: (...args: unknown[]) => finishGrammarSheet(...args),
  markLettersSeen: (...args: unknown[]) => markLettersSeen(...args),
}));
vi.mock("next/cache", () => ({ revalidatePath: (...args: unknown[]) => revalidatePath(...args) }));

const { finishSheetAction, markLettersSeenAction } = await import("./grammar");

const letters = ruAlphabet.letters.slice(0, 5).map((letter) => letter.lower);

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  vi.stubEnv("GRAMMAR_DRAFTS", "show");
  vi.stubEnv("ALPHABET_DRAFTS", "show");
  getUser.mockResolvedValue({ data: { user: { id: "u" } } });
  listEnrollments.mockResolvedValue([{ language: "ru" }]);
  finishGrammarSheet.mockResolvedValue(true);
  markLettersSeen.mockResolvedValue(5);
});

describe("finishSheetAction", () => {
  it("records a sheet of the learner's language and reports whether it was new", async () => {
    expect(await finishSheetAction({ pointId: "ru-a1-gender" })).toEqual({ ok: true, created: true });
    expect(finishGrammarSheet).toHaveBeenCalledWith(expect.anything(), "ru", "ru-a1-gender");
    expect(revalidatePath).toHaveBeenCalledWith("/grammar");
    finishGrammarSheet.mockResolvedValue(false);
    expect(await finishSheetAction({ pointId: "ru-a1-gender" })).toEqual({ ok: true, created: false });
  });

  it("refuses a point that is not in the learner's course, or not a string of a sane size", async () => {
    expect(await finishSheetAction({ pointId: "it-a1-articles" })).toEqual({ ok: false });
    expect(await finishSheetAction({ pointId: "ru-a1-nope" })).toEqual({ ok: false });
    expect(await finishSheetAction({ pointId: "x".repeat(81) })).toEqual({ ok: false });
    expect(await finishSheetAction({} as { pointId: string })).toEqual({ ok: false });
    expect(finishGrammarSheet).not.toHaveBeenCalled();
  });

  it("refuses without a session or an enrollment", async () => {
    getUser.mockResolvedValue({ data: { user: null } });
    expect(await finishSheetAction({ pointId: "ru-a1-gender" })).toEqual({ ok: false });
    getUser.mockResolvedValue({ data: { user: { id: "u" } } });
    listEnrollments.mockResolvedValue([]);
    expect(await finishSheetAction({ pointId: "ru-a1-gender" })).toEqual({ ok: false });
    expect(finishGrammarSheet).not.toHaveBeenCalled();
  });

  it("reports a database failure without throwing", async () => {
    finishGrammarSheet.mockRejectedValue(new Error("boom"));
    expect(await finishSheetAction({ pointId: "ru-a1-gender" })).toEqual({ ok: false });
  });
});

describe("markLettersSeenAction", () => {
  it("marks the letters of the learner's alphabet", async () => {
    expect(await markLettersSeenAction({ letters })).toEqual({ ok: true, created: 5 });
    expect(markLettersSeen).toHaveBeenCalledWith(expect.anything(), "ru", letters);
    expect(revalidatePath).toHaveBeenCalledWith("/alphabet");
  });

  it("refuses letters that are not in the alphabet, duplicates, too many, or none", async () => {
    expect(await markLettersSeenAction({ letters: ["x"] })).toEqual({ ok: false });
    expect(await markLettersSeenAction({ letters: [letters[0]!, letters[0]!] })).toEqual({ ok: false });
    expect(await markLettersSeenAction({ letters: ruAlphabet.letters.slice(0, 6).map((letter) => letter.lower) })).toEqual({ ok: false });
    expect(await markLettersSeenAction({ letters: [] })).toEqual({ ok: false });
    expect(markLettersSeen).not.toHaveBeenCalled();
  });

  it("refuses a language without a script to learn", async () => {
    listEnrollments.mockResolvedValue([{ language: "it" }]);
    expect(await markLettersSeenAction({ letters })).toEqual({ ok: false });
    expect(markLettersSeen).not.toHaveBeenCalled();
  });
});
