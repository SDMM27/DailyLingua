import { describe, expect, it, vi } from "vitest";
import type { CreateCustomLessonResult } from "@/lib/schemas/custom-lesson";
import { handleCreateLesson } from "./handler";

vi.mock("server-only", () => ({}));

async function call(body: unknown, { isDemo = false, fails = false } = {}) {
  const createCustomLesson = vi.fn(async (): Promise<CreateCustomLessonResult> => {
    if (fails) throw new Error("db down");
    return { status: "busy" };
  });
  const request = new Request("http://localhost/api/lessons", { method: "POST", body: JSON.stringify(body) });
  const response = await handleCreateLesson(request, { getRepository: async () => ({ isDemo, createCustomLesson }) });
  return { response, createCustomLesson };
}

describe("handleCreateLesson", () => {
  it("answers with the outcome", async () => {
    const { response, createCustomLesson } = await call({ language: "ru", subject: " Napoléon " });
    expect(await response.json()).toEqual({ status: "busy" });
    expect(createCustomLesson).toHaveBeenCalledWith({ language: "ru", subject: "Napoléon" });
  });

  it.each([
    ["the demo", { language: "ru", subject: "Napoléon" }, true, 403],
    ["an unknown language", { language: "xx", subject: "Napoléon" }, false, 400],
    ["an emoji alone", { language: "ru", subject: "😀" }, false, 400],
    ["one letter", { language: "ru", subject: "a" }, false, 400],
    ["a long text", { language: "ru", subject: "a".repeat(121) }, false, 400],
  ])("refuses %s", async (_, body, isDemo, status) => {
    const { response, createCustomLesson } = await call(body, { isDemo });
    expect(response.status).toBe(status);
    expect(createCustomLesson).not.toHaveBeenCalled();
  });

  it("does not leak an error", async () => {
    const { response } = await call({ language: "ru", subject: "Napoléon" }, { fails: true });
    expect(response.status).toBe(503);
    expect(await response.text()).not.toContain("db down");
  });
});
