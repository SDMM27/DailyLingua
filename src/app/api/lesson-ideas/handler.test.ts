import { describe, expect, it, vi } from "vitest";
import type { LessonIdeasResult } from "@/lib/schemas/passion";
import { handleLessonIdeas } from "./handler";

vi.mock("server-only", () => ({}));

async function call(body: unknown, { isDemo = false, fails = false } = {}) {
  const requestLessonIdeas = vi.fn(async (): Promise<LessonIdeasResult> => {
    if (fails) throw new Error("db down");
    return { status: "limit" };
  });
  const request = new Request("http://localhost/api/lesson-ideas", { method: "POST", body: JSON.stringify(body) });
  return { response: await handleLessonIdeas(request, { getRepository: async () => ({ isDemo, requestLessonIdeas }) }), requestLessonIdeas };
}

describe("handleLessonIdeas", () => {
  it("answers with the outcome", async () => {
    const { response, requestLessonIdeas } = await call({ language: "it" });
    expect(await response.json()).toEqual({ status: "limit" });
    expect(requestLessonIdeas).toHaveBeenCalledWith({ language: "it", more: false });
  });
  it("refuses the demo and an unknown language", async () => {
    expect((await call({ language: "it" }, { isDemo: true })).response.status).toBe(403);
    expect((await call({ language: "xx" })).response.status).toBe(400);
  });
  it("does not leak an error", async () => {
    const { response } = await call({ language: "it" }, { fails: true });
    expect(response.status).toBe(503);
    expect(await response.text()).not.toContain("db down");
  });
});
