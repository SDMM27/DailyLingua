import { describe, expect, it, vi } from "vitest";
import { MAX_SENTENCE } from "@/lib/domain/text-words";
import type { WordLookupResult } from "@/lib/schemas/vocabulary";
import { handleWordLookupRequest } from "./handler";

vi.mock("server-only", () => ({}));

const INPUT = { language: "ru", word: "поют", sentence: "Птицы поют." };

async function call(body: unknown, { isDemo = false, fails = false } = {}) {
  const lookUpWord = vi.fn(async (): Promise<WordLookupResult> => {
    if (fails) throw new Error("db down");
    return { status: "limit" };
  });
  const request = new Request("http://localhost/api/word-lookup", { method: "POST", body: JSON.stringify(body) });
  const response = await handleWordLookupRequest(request, { getRepository: async () => ({ isDemo, lookUpWord }) });
  return { response, lookUpWord };
}

describe("handleWordLookupRequest", () => {
  it("answers with the outcome of the lookup", async () => {
    const { response, lookUpWord } = await call(INPUT);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ status: "limit" });
    expect(lookUpWord).toHaveBeenCalledWith(INPUT);
  });

  it.each([
    ["the demo", INPUT, true, 403],
    ["an unknown language", { ...INPUT, language: "xx" }, false, 400],
    ["an empty word", { ...INPUT, word: " " }, false, 400],
    ["a whole text", { ...INPUT, sentence: "а".repeat(MAX_SENTENCE + 1) }, false, 400],
  ])("refuses %s", async (_, body, isDemo, status) => {
    const { response, lookUpWord } = await call(body, { isDemo });
    expect(response.status).toBe(status);
    expect(lookUpWord).not.toHaveBeenCalled();
  });

  it("does not leak an error", async () => {
    const { response } = await call(INPUT, { fails: true });
    expect(response.status).toBe(503);
    expect(await response.text()).not.toContain("db down");
  });
});
