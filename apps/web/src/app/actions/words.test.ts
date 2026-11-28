import { DataError } from "@dailylingua/data";
import { beforeEach, describe, expect, it, vi } from "vitest";

const getUser = vi.fn();
const saveWord = vi.fn();
const deleteWord = vi.fn();
const setListActive = vi.fn();
const revalidatePath = vi.fn();

vi.mock("@/lib/supabase/server", () => ({ createSupabaseServerClient: async () => ({ auth: { getUser } }) }));
vi.mock("@dailylingua/data", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@dailylingua/data")>()),
  saveWord: (...args: unknown[]) => saveWord(...args),
  deleteWord: (...args: unknown[]) => deleteWord(...args),
  setListActive: (...args: unknown[]) => setListActive(...args),
}));
vi.mock("next/cache", () => ({ revalidatePath: (...args: unknown[]) => revalidatePath(...args) }));
vi.mock("next/navigation", () => ({
  redirect: (path: string) => {
    throw new Error(`NEXT_REDIRECT ${path}`);
  },
}));

const { deleteWordAction, saveWordAction, setListStateAction } = await import("./words");

const LIST = "a1000000-0000-4000-8000-0000000000c7";
const WORD = "b1000000-0000-4000-8000-0000000000c7";

function form(values: Record<string, string>): FormData {
  const data = new FormData();
  for (const [key, value] of Object.entries(values)) data.set(key, value);
  return data;
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  getUser.mockResolvedValue({ data: { user: { id: "u" } } });
  saveWord.mockResolvedValue(WORD);
});

describe("saveWordAction", () => {
  it("saves the trimmed word then goes back to the list the learner was on", async () => {
    await expect(
      saveWordAction({ attempt: 0 }, form({ language: "it", term: "  ciao ", translation: "salut", example: "", listId: LIST, list: LIST })),
    ).rejects.toThrow(`NEXT_REDIRECT /library/words?list=${LIST}`);
    expect(saveWord).toHaveBeenCalledWith(expect.anything(), { language: "it", term: "ciao", translation: "salut", example: "", listId: LIST });
    expect(revalidatePath).toHaveBeenCalledWith("/library/words");
  });

  it("edits a word when an id is given and falls back to the whole list for a path that is not a list id", async () => {
    await expect(
      saveWordAction({ attempt: 0 }, form({ id: WORD, language: "it", term: "a", translation: "b", list: "https://evil.example" })),
    ).rejects.toThrow("NEXT_REDIRECT /library/words");
    expect(saveWord).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ id: WORD, listId: undefined }));
  });

  it("refuses an empty or too long field without calling the database, and keeps what was typed", async () => {
    const cases: Record<string, string>[] = [
      { language: "it", term: "  ", translation: "b" },
      { language: "it", term: "a", translation: "" },
      { language: "it", term: "x".repeat(121), translation: "b" },
      { language: "it", term: "a", translation: "b", example: "x".repeat(501) },
      { language: "Italian", term: "a", translation: "b" },
      { language: "it", term: "a", translation: "b", listId: "not-a-uuid" },
    ];
    for (const values of cases) {
      const state = await saveWordAction({ attempt: 2 }, form(values));
      expect(state).toMatchObject({ attempt: 3, error: "invalid", term: values.term });
    }
    expect(saveWord).not.toHaveBeenCalled();
  });

  it("maps a database failure to an error key and keeps the fields", async () => {
    saveWord.mockRejectedValue(new DataError("not_found"));
    const state = await saveWordAction({ attempt: 0 }, form({ id: WORD, language: "it", term: "a", translation: "b" }));
    expect(state).toEqual({ attempt: 1, error: "notFound", term: "a", translation: "b", example: "", listId: "" });
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("sends a signed-out visitor to the sign-in page", async () => {
    getUser.mockResolvedValue({ data: { user: null } });
    await expect(saveWordAction({ attempt: 0 }, form({ language: "it", term: "a", translation: "b" }))).rejects.toThrow("NEXT_REDIRECT /sign-in");
    expect(saveWord).not.toHaveBeenCalled();
  });
});

describe("deleteWordAction", () => {
  it("deletes the word and goes back to the list", async () => {
    await expect(deleteWordAction(form({ id: WORD, list: LIST }))).rejects.toThrow(`NEXT_REDIRECT /library/words?list=${LIST}`);
    expect(deleteWord).toHaveBeenCalledWith(expect.anything(), WORD);
  });

  it("goes back to the list with the error key when the database fails", async () => {
    deleteWord.mockRejectedValue(new DataError("not_found"));
    await expect(deleteWordAction(form({ id: WORD, list: LIST }))).rejects.toThrow(`NEXT_REDIRECT /library/words?list=${LIST}&error=notFound`);
  });

  it("ignores an id that is not a uuid", async () => {
    await expect(deleteWordAction(form({ id: "x" }))).rejects.toThrow("NEXT_REDIRECT /library/words");
    expect(deleteWord).not.toHaveBeenCalled();
  });
});

describe("setListStateAction", () => {
  it("pauses and resumes a list", async () => {
    await setListStateAction(form({ listId: LIST, active: "false" }));
    await setListStateAction(form({ listId: LIST, active: "true" }));
    expect(setListActive).toHaveBeenNthCalledWith(1, expect.anything(), LIST, false);
    expect(setListActive).toHaveBeenNthCalledWith(2, expect.anything(), LIST, true);
    expect(revalidatePath).toHaveBeenCalledWith("/library/words");
  });

  it("goes back to the list with the error key when the database fails", async () => {
    setListActive.mockRejectedValue(new DataError("unknown"));
    await expect(setListStateAction(form({ listId: LIST, active: "false", list: "all" }))).rejects.toThrow("NEXT_REDIRECT /library/words?error=generic");
  });

  it("ignores an id that is not a uuid", async () => {
    await setListStateAction(form({ listId: "x", active: "true" }));
    expect(setListActive).not.toHaveBeenCalled();
  });
});
