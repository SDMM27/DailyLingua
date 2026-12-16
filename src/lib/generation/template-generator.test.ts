import { describe, expect, it } from "vitest";
import { LANGUAGE_CODES } from "@/lib/domain/languages";
import type { GenerationRequest } from "@/lib/schemas/generation";
import { createTemplateGenerator } from "./template-generator";
import { validateGeneratedMission } from "./validate";

function request(): GenerationRequest {
  return {
    date: "2026-10-13",
    sessions: LANGUAGE_CODES.map((language, i) => ({
      language,
      level: "B1",
      targetLevel: "B2",
      focus: "",
      purpose: "general",
      topics: ["société"],
      minutes: 10,
      productionMode: i % 2 === 0 ? "writing" : "spoken",
      productionMinutes: 4,
      candidates: [
        {
          id: `c-${language}`,
          type: "article",
          title: "Un titre",
          summary: "Un résumé",
          sourceName: "Source",
          difficulty: "B1",
          durationMinutes: 5,
          categories: [],
          topics: [],
          publishedAt: null,
        },
      ],
    })),
  };
}

describe("createTemplateGenerator", () => {
  const generator = createTemplateGenerator();

  it("asks for an argued opinion from B2, and keeps the simpler task below", async () => {
    const base = request();
    const atLevel = (level: "A2" | "B2") => ({ ...base, sessions: base.sessions.slice(0, 2).map((s) => ({ ...s, level })) });
    const b2 = await generator.generate(atLevel("B2"));
    const [writing, spoken] = b2.sessions.map((s) => s.production.prompt);
    expect(writing).toMatch(/^En .*avis argumenté sur « Un titre »/);
    expect(spoken).toContain("avis argumenté");
    expect(spoken).toMatch(/puis dis-le à voix haute\.$/);
    const a2 = await generator.generate(atLevel("A2"));
    expect(a2.sessions[0].production.prompt).not.toContain("avis argumenté");
  });

  it("produces a valid session for every language", async () => {
    const req = request();
    const result = await generator.generate(req);
    expect(generator.name).toBe("template");
    expect(result).toMatchObject({ source: "template", model: "template", promptVersion: null, usage: null });
    const sessions = validateGeneratedMission(result, req);
    expect(sessions).toHaveLength(LANGUAGE_CODES.length);
    for (const [i, session] of sessions.entries()) {
      expect(session.content.id).toBe(`c-${LANGUAGE_CODES[i]}`);
      expect(session.questions).toEqual([]);
      expect(session.expressions).toEqual([]);
      expect(session.production.hints.length).toBeGreaterThanOrEqual(2);
    }
  });

  it("names the language in French and adapts to the mode", async () => {
    const result = await generator.generate(request());
    const [ru, it_] = result.sessions;
    expect(ru.production.prompt).toContain("En russe");
    expect(ru.production.prompt).toContain("résume");
    expect(it_.production.prompt).toContain("« Un titre »");
    expect(it_.production.prompt).toBe(
      "En italien, écris ce que tu dirais à quelqu’un pour lui raconter « Un titre » et donner ton avis, puis dis-le à voix haute.",
    );
    expect(it_.production.hints_fr.join(" ")).not.toMatch(/enregistr|réécoute/i);
  });
});
