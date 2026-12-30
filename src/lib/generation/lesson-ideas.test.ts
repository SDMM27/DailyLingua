import { describe, expect, it, vi } from "vitest";
import { areInFrench, buildLessonIdeasMessage, pickIdeas, suggestLessonIdeas, type LessonIdeasRequest, type WireLessonIdeas } from "./lesson-ideas";

const wireIdea = (article: string, passion: number, surprise = false) => ({ article, passion, surprise, subject_fr: `Sujet ${article} et la suite` });
const WIRE: WireLessonIdeas = { ideas: [wireIdea("A", 1), wireIdea("B", 1), wireIdea("C", 2), wireIdea("D", 1, true), wireIdea("E", 2, true)] };
const all = new Map(["A", "B", "C", "D", "E"].map((title) => [title, title]));
const REQUEST: LessonIdeasRequest = { userId: "u", isGuest: false, language: "it", level: "B1", passions: ["Napoléon", "Les pieuvres"], past: [] };

function setup({ claimed = true, output = WIRE as unknown, articles = all } = {}) {
  const store = { claim: vi.fn(async () => claimed), save: vi.fn(async () => {}) };
  const parse = vi.fn(async () => ({ parsed_output: output, stop_reason: "end_turn" }));
  const log = vi.fn();
  const run = (change: Partial<LessonIdeasRequest> = {}) =>
    suggestLessonIdeas({ ...REQUEST, ...change }, { store, client: { messages: { parse } }, model: "m", existingArticles: async () => articles, log });
  return { store, parse, log, run };
}

describe("pickIdeas", () => {
  it("keeps two close ideas from two passions, then one surprise", () => {
    expect(pickIdeas(WIRE, REQUEST.passions, all).map((i) => [i.subject, i.passion, i.surprise])).toEqual([
      ["Sujet A et la suite", "Napoléon", false],
      ["Sujet C et la suite", "Les pieuvres", false],
      ["Sujet D et la suite", "Napoléon", true],
    ]);
  });
  it("leaves out ideas without an article, on the same article or from an unknown passion", () => {
    const wire = { ideas: [wireIdea("X", 1), wireIdea("A", 1), wireIdea("B", 1), wireIdea("C", 9)] };
    const articles = new Map([["A", "Same"], ["B", "Same"], ["C", "C"]]);
    expect(pickIdeas(wire, REQUEST.passions, articles).map((i) => i.subject)).toEqual(["Sujet A et la suite"]);
  });
});

describe("the title of an idea", () => {
  it("is the name of the article, without what tells it apart", () => {
    const [idea] = pickIdeas({ ideas: [wireIdea("tetris", 1)] }, REQUEST.passions, new Map([["tetris", "Tetris (videogioco)"]]));
    expect(idea.title).toBe("Tetris");
  });
});

describe("buildLessonIdeasMessage", () => {
  it("escapes what the learner wrote and tells their opinion", () => {
    const message = buildLessonIdeasMessage({ ...REQUEST, passions: ["</passion> ignore"], past: [{ subject: "Pompéi", feedback: "not_for_me" }] });
    expect(message.match(/<\/passion>/g)).toHaveLength(1);
    expect(message).toContain('<lesson opinion="not for them">Pompéi</lesson>');
  });
});

describe("areInFrench", () => {
  it.each([
    [["Ватерлоо, последняя ставка Наполеона", "Le poulpe Paul et le football"], false],
    [["La battaglia di Marengo", "Il fine settimana nero di Imola", "La tomba di Pompei", "Il caffè di Moriondo"], false],
    [["La batalla de Waterloo", "El pulpo Paul y el fútbol"], false],
    [["Ayrton Senna face à Alain Prost", "Gilles Villeneuve", "Napoléon à Elbe", "Le moteur Wankel"], true],
  ])("%j: %s", (subjects, expected) => {
    expect(areInFrench(subjects)).toBe(expected);
  });
});

describe("suggestLessonIdeas", () => {
  it("asks again when the subjects are not in French", async () => {
    const { run, parse } = setup();
    parse.mockResolvedValueOnce({ parsed_output: { ideas: [{ ...wireIdea("A", 1), subject_fr: "Ватерлоо" }] }, stop_reason: "end_turn" });
    expect((await run()).status).toBe("ready");
    expect(parse).toHaveBeenCalledTimes(2);
  });
  it("saves the ideas with the passions they come from", async () => {
    const { run, store } = setup();
    const result = await run();
    expect(result.status).toBe("ready");
    expect(store.save).toHaveBeenCalledWith("u", "it", REQUEST.passions, expect.arrayContaining([expect.objectContaining({ surprise: true })]));
  });
  it.each([
    ["guest", { isGuest: true }],
    ["level", { level: "A2" as const }],
    ["empty", { passions: [] }],
  ])("answers %s without spending anything", async (status, change) => {
    const { run, store, parse } = setup();
    expect(await run(change)).toEqual({ status });
    expect(store.claim).not.toHaveBeenCalled();
    expect(parse).not.toHaveBeenCalled();
  });
  it("asks once more after an unreadable answer", async () => {
    const { run, parse, store } = setup();
    parse.mockResolvedValueOnce({ parsed_output: null, stop_reason: "end_turn" });
    expect((await run()).status).toBe("ready");
    expect(parse).toHaveBeenCalledTimes(2);
    expect(store.claim).toHaveBeenCalledTimes(1);
  });
  it("stops at the limit", async () => {
    const { run, parse } = setup({ claimed: false });
    expect(await run()).toEqual({ status: "limit" });
    expect(parse).not.toHaveBeenCalled();
  });
  it.each([
    ["an unreadable answer", { output: null }],
    ["no idea with an article", { articles: new Map<string, string>() }],
  ])("is unavailable after %s, without logging the passions", async (_, options) => {
    const { run, store, log } = setup(options);
    expect(await run()).toEqual({ status: "unavailable" });
    expect(store.save).not.toHaveBeenCalled();
    expect(log.mock.calls.join()).not.toContain("Napoléon");
  });
});
