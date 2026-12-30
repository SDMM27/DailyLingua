import Anthropic from "@anthropic-ai/sdk";
import { describe, expect, it, vi } from "vitest";
import type { SourcePassage } from "@/lib/content/wikipedia";
import type { WireLesson, WireLessonReview } from "./custom-lesson";
import { startCustomLesson, type CustomLessonStore } from "./custom-lesson-service";
import { applyReview, lessonDefect, writeCustomLesson, type LessonWriterDeps } from "./write-custom-lesson";

const PASSAGES: SourcePassage[] = ["A", "A", "B", "C"].map((article, i) => ({
  id: `S${i + 1}`,
  article,
  url: `https://it.wikipedia.org/wiki/${article}`,
  text: `Il passaggio numero ${i + 1} racconta una storia vera e lunga.`,
}));

function lesson(change: Partial<WireLesson> = {}): WireLesson {
  return {
    question_fr: "Pourquoi ?",
    answer_fr: "Parce que.",
    title_fr: "Une histoire",
    hook: "Perché?",
    scale: null,
    chapters: [1, 3, 4].map((n) => ({
      label_fr: "Turin",
      title_fr: `Chapitre ${n}`,
      highlight: "Una frase.",
      paragraphs: [`Il testo del capitolo ${n}.`],
      evidence: [{ passage: `S${n}`, quote: `passaggio numero ${n} racconta` }],
    })),
    video_watch_for_fr: "Un objet.",
    gap: { sentence_with_blank: "Una ___ vera.", answer: "storia", distractors: ["porta", "strada"] },
    opinion: { question: "Che ne pensi?", question_fr: "Qu’en penses-tu ?" },
    takeaways_fr: ["Un fait."],
    next_subjects_fr: ["Autre chose"],
    ...change,
  };
}
const REVIEW: WireLessonReview = { fact_problems: [], language_problems: [], level_fits: true, interest: 4, comment_fr: "" };
const REQUEST = { subject: "Le café", language: "it", level: "B1" } as const;

function writer(answers: unknown[], change: Partial<LessonWriterDeps> = {}) {
  const parse = vi.fn(async () => ({
    parsed_output: answers.shift() ?? null,
    stop_reason: "end_turn",
    usage: { input_tokens: 1_000_000, output_tokens: 0 },
  }));
  const deps: LessonWriterDeps = {
    client: { messages: { parse } },
    model: "claude-sonnet-5-6",
    findPassages: async () => PASSAGES,
    findImages: async () =>
      new Map([["A", { url: "https://upload.wikimedia.org/a.jpg", page: "https://commons.wikimedia.org/a", credit: "X", licence: "CC BY" }]]),
    searchVideos: null,
    searchPodcasts: async () => [],
    ...change,
  };
  return { deps, parse };
}
const PLAN = { wikipedia_queries: ["caffè"], video_query: "storia del caffè", podcast_queries: ["caffè"] };
const VIDEOS = [{ id: "aaaaaaaaaaa", title: "Caffè", channel: "Museo", description: "", minutes: 5 }];

describe("lessonDefect", () => {
  it("accepts a lesson whose chapters quote their sources", () => {
    expect(lessonDefect(lesson(), PASSAGES, "it")).toBeNull();
  });

  it("refuses an invented quotation, a missing blank and a repeated answer", () => {
    const invented = lesson();
    invented.chapters[1].evidence = [{ passage: "S3", quote: "una frase che non esiste" }];
    expect(lessonDefect(invented, PASSAGES, "it")).toMatch(/quotation/);
    expect(lessonDefect(lesson({ gap: { ...lesson().gap, sentence_with_blank: "Una storia." } }), PASSAGES, "it")).toMatch(/gap/);
    expect(lessonDefect(lesson({ gap: { ...lesson().gap, distractors: ["storia", "porta"] } }), PASSAGES, "it")).toMatch(/gap/);
  });
});

describe("applyReview", () => {
  it("applies the serious corrections and lists the facts it cannot correct", () => {
    const { lesson: corrected, doubts } = applyReview(lesson(), {
      ...REVIEW,
      fact_problems: [
        { text: "del capitolo 1", problem_fr: "faux", correction: "del primo capitolo", serious: true },
        { text: "del capitolo 3", problem_fr: "invérifiable", correction: "", serious: true },
        { text: "absent du texte", problem_fr: "introuvable", correction: "x", serious: true },
      ],
      language_problems: [{ text: "Una frase", correction: "Un'altra frase", serious: false }],
    }, "it");
    expect(corrected.chapters[0].paragraphs).toEqual(["Il testo del primo capitolo."]);
    expect(corrected.chapters[0].highlight).toBe("Una frase.");
    expect(corrected.chapters[0].evidence).toEqual(lesson().chapters[0].evidence);
    expect(doubts).toEqual(["invérifiable", "introuvable"]);
  });
});

describe("applyReview, on short texts", () => {
  const fix = (paragraph: string, text: string, correction: string) => {
    const draft = lesson();
    draft.chapters[0].paragraphs = [paragraph];
    const review = { ...REVIEW, fact_problems: [{ text, correction, problem_fr: "doute", serious: true }] };
    const { lesson: corrected, doubts } = applyReview(draft, review, "it");
    return [corrected.chapters[0].paragraphs[0], doubts.length];
  };
  it("replaces whole words only, and keeps the text when the place is not certain", () => {
    expect(fix("La famiglia e gli altri", "gli", "i")).toEqual(["La famiglia e i altri", 0]);
    expect(fix("La famiglia", "gli", "i")).toEqual(["La famiglia", 1]);
    expect(fix("Nel 1806 e nel 1806", "1806", "1807")).toEqual(["Nel 1806 e nel 1806", 1]);
    expect(fix("Costa poco.", "poco", "5 $& $$")).toEqual(["Costa 5 $& $$.", 0]);
  });
});

describe("writeCustomLesson", () => {
  it("returns a lesson with its sources, a picture shown once and no video without a key", async () => {
    const { deps } = writer([PLAN, lesson(), REVIEW]);
    const steps: string[] = [];
    let dollars = 0;
    const { content } = await writeCustomLesson(REQUEST, deps, {
      onStep: async (step) => void steps.push(step),
      onCost: (spent) => (dollars += spent),
    });
    expect(content.sources.map((s) => s.title)).toEqual(["A", "B", "C"]);
    expect(content.chapters.map((c) => c.image?.credit)).toEqual(["X", undefined, undefined]);
    expect(content.gap).toEqual({ before: "Una ", after: " vera.", answer: "storia", choices: ["porta", "storia", "strada"] });
    expect(content.videoId).toBeNull();
    expect(steps).toEqual(["writing", "checking", "illustrating"]);
    expect(dollars).toBeCloseTo(6);
  });

  it("keeps the video the model chose, and none when it chose none or the search fails", async () => {
    const choose = async (choice: unknown, searchVideos: LessonWriterDeps["searchVideos"] = async () => VIDEOS) =>
      (await writeCustomLesson(REQUEST, writer([PLAN, lesson(), REVIEW, choice], { searchVideos }).deps)).content.videoId;
    expect(await choose({ number: 1 })).toBe("aaaaaaaaaaa");
    expect(await choose({ number: null })).toBeNull();
    expect(await choose({ number: 7 })).toBeNull();
    expect(await choose({ number: 1 }, async () => Promise.reject(new Error("quota")))).toBeNull();
  });

  it("keeps the podcast the model chose, and none when it chose none or the search fails", async () => {
    const episode = {
      title: "Il caffè",
      show: "Storia",
      audioUrl: "https://cdn.example.net/1.mp3",
      pageUrl: "https://podcasts.apple.com/it/podcast/1",
      minutes: 12,
    };
    const choose = async (choice: unknown, searchPodcasts: LessonWriterDeps["searchPodcasts"] = async () => [{ ...episode, description: "Non conservata" }]) =>
      (await writeCustomLesson(REQUEST, writer([PLAN, lesson(), REVIEW, choice], { searchPodcasts }).deps)).content.podcast;
    expect(await choose({ number: 1, listen_for_fr: "Un lieu." })).toEqual({ ...episode, listenFor: "Un lieu." });
    expect(await choose({ number: null, listen_for_fr: "" })).toBeNull();
    expect(await choose({ number: 1, listen_for_fr: "" }, async () => Promise.reject(new Error("down")))).toBeNull();
  });

  it("writes again once after a defect, then gives up", async () => {
    const bad = lesson({ chapters: [] });
    const once = writer([PLAN, bad, lesson(), REVIEW]);
    await expect(writeCustomLesson(REQUEST, once.deps)).resolves.toBeTruthy();
    const twice = writer([PLAN, bad, bad]);
    await expect(writeCustomLesson(REQUEST, twice.deps)).rejects.toThrow(/inutilisable/);
    expect(twice.parse).toHaveBeenCalledTimes(3);
  });

  it("does not pay for a lesson without enough sources", async () => {
    const { deps, parse } = writer([PLAN], { findPassages: async () => PASSAGES.slice(0, 2) });
    await expect(writeCustomLesson(REQUEST, deps)).rejects.toThrow(/sources/);
    expect(parse).toHaveBeenCalledTimes(1);
  });
});

describe("startCustomLesson", () => {
  function setup(answers: unknown[], claimed: Awaited<ReturnType<CustomLessonStore["claim"]>> = { id: "lesson-1" }, writerChange: Partial<LessonWriterDeps> = {}) {
    const store = {
      claim: vi.fn(async () => claimed),
      setStep: vi.fn(async () => {}),
      finish: vi.fn(async () => {}),
      fail: vi.fn(async () => {}),
      recordCost: vi.fn(async () => {}),
      refund: vi.fn(async () => {}),
    } satisfies CustomLessonStore;
    const works: (() => Promise<void>)[] = [];
    const logs: string[] = [];
    const { deps } = writer(answers, writerChange);
    const start = (change = {}) =>
      startCustomLesson(
        { ...REQUEST, userId: "u", isGuest: false, ...change },
        { store, writer: deps, cap: 25, later: (work) => void works.push(work), log: (m) => void logs.push(m) },
      );
    return { store, works, logs, start };
  }

  it("answers before writing, then stores the lesson and its cost", async () => {
    const { store, works, start } = setup([PLAN, lesson(), REVIEW]);
    expect(await start()).toEqual({ status: "started", id: "lesson-1" });
    expect(store.finish).not.toHaveBeenCalled();
    await works[0]();
    expect(store.finish).toHaveBeenCalledWith("lesson-1", expect.objectContaining({ title: "Une histoire" }));
    expect(store.recordCost).toHaveBeenCalledWith("lesson-1", expect.closeTo(6));
  });

  it("keeps the month's lesson and counts the cost when the text was paid for but could not be read", async () => {
    const { store, works, start } = setup([]);
    const parse = vi
      .fn()
      .mockResolvedValueOnce({ parsed_output: PLAN, stop_reason: "end_turn", usage: { input_tokens: 0, output_tokens: 0 } })
      .mockRejectedValue(new Anthropic.AnthropicError("truncated"));
    const paid = setup([], { id: "lesson-1" }, { client: { messages: { parse } } });
    await paid.start();
    await paid.works[0]();
    expect(paid.store.refund).not.toHaveBeenCalled();
    const [, dollars] = paid.store.recordCost.mock.calls[0] as unknown as [string, number];
    expect(dollars).toBeGreaterThan(0.16);
    await start();
    await works[0]();
    expect(store.refund).toHaveBeenCalledWith("lesson-1");
  });

  it("gives up before the server is stopped", async () => {
    vi.useFakeTimers();
    try {
      const { store, works, start } = setup([PLAN], { id: "lesson-1" }, { findPassages: () => new Promise(() => {}) });
      await start();
      const work = works[0]();
      await vi.advanceTimersByTimeAsync(271_000);
      await work;
      expect(store.fail).toHaveBeenCalledWith("lesson-1");
      expect(store.refund).toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
    }
  });

  it("marks the lesson as failed without logging its subject", async () => {
    const { store, works, logs, start } = setup([]);
    await start();
    await works[0]();
    expect(store.fail).toHaveBeenCalledWith("lesson-1");
    expect(logs.join()).not.toContain(REQUEST.subject);
  });

  it("refuses guests and beginners before reserving anything, and passes the refusals on", async () => {
    const { store, start } = setup([]);
    expect(await start({ isGuest: true })).toEqual({ status: "guest" });
    expect(await start({ level: "A2" })).toEqual({ status: "level" });
    expect(store.claim).not.toHaveBeenCalled();
    const full = setup([], "limit");
    expect(await full.start()).toEqual({ status: "limit" });
    expect(full.works).toHaveLength(0);
  });
});
