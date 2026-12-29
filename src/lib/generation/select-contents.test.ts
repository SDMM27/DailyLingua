import { describe, expect, it } from "vitest";
import type { CandidateContent } from "@/lib/schemas/generation";
import { buildRanks } from "@/lib/domain/frequency";
import { diversePicks, rankCandidates, targetLevel, type RankOptions } from "./select-contents";

const NOW = new Date("2026-10-13T12:00:00Z");

function candidate(id: string, overrides: Partial<CandidateContent> = {}): CandidateContent {
  return {
    id,
    type: "article",
    title: `Titre ${id}`,
    summary: "Résumé",
    sourceName: "Source",
    difficulty: "B1",
    durationMinutes: 5,
    categories: [],
    topics: [],
    publishedAt: "2026-10-13T08:00:00Z",
    ...overrides,
  };
}

const base: RankOptions = {
  level: "B1",
  difficulty: "matched",
  contentTypes: ["article"],
  minutes: 20,
  excludeIds: new Set<string>(),
  now: NOW,
};

const ids = (list: CandidateContent[]) => list.map((c) => c.id);

describe("targetLevel", () => {
  it("shifts by difficulty mode", () => {
    expect(targetLevel("B1", "comfortable")).toBe("A2");
    expect(targetLevel("B1", "matched")).toBe("B1");
    expect(targetLevel("B1", "challenge")).toBe("B2");
  });

  it("clamps at both ends", () => {
    expect(targetLevel("A1", "comfortable")).toBe("A1");
    expect(targetLevel("C2", "challenge")).toBe("C2");
  });
});

describe("rankCandidates", () => {
  it("prefers the level that fits the difficulty mode", () => {
    const list = [candidate("a", { difficulty: "A2" }), candidate("b", { difficulty: "B1" }), candidate("c", { difficulty: "B2" })];
    expect(ids(rankCandidates(list, base))[0]).toBe("b");
    expect(ids(rankCandidates(list, { ...base, difficulty: "challenge" }))[0]).toBe("c");
    expect(ids(rankCandidates(list, { ...base, difficulty: "comfortable" }))[0]).toBe("a");
  });

  it("prefers a wanted type", () => {
    const list = [candidate("a", { type: "podcast" }), candidate("b", { type: "article" })];
    expect(ids(rankCandidates(list, base))).toEqual(["b", "a"]);
  });

  it("prefers contents short enough for the time", () => {
    const list = [candidate("long", { durationMinutes: 30 }), candidate("short", { durationMinutes: 8 })];
    expect(ids(rankCandidates(list, base))).toEqual(["short", "long"]);
  });

  it("prefers fresh contents, with unknown dates counted as old", () => {
    const list = [
      candidate("undated", { publishedAt: null }),
      candidate("old", { publishedAt: "2026-09-01T00:00:00Z" }),
      candidate("fresh", { publishedAt: "2026-10-13T10:00:00Z" }),
    ];
    expect(ids(rankCandidates(list, base))[0]).toBe("fresh");
    expect(ids(rankCandidates(list, base)).at(-1)).not.toBe("fresh");
  });

  it("lets a newer content of a neighbouring level pass one that has been there for days", () => {
    const list = [
      candidate("days", { publishedAt: "2026-10-07T12:00:00Z" }),
      candidate("today", { difficulty: "A2", publishedAt: "2026-10-13T11:00:00Z" }),
    ];
    expect(ids(rankCandidates(list, base))).toEqual(["today", "days"]);
  });

  it("never lets freshness make up for two levels", () => {
    const list = [candidate("old", { publishedAt: null }), candidate("far", { difficulty: "C1", publishedAt: "2026-10-13T12:00:00Z" })];
    expect(ids(rankCandidates(list, base))).toEqual(["old", "far"]);
  });

  it("excludes used ids", () => {
    const list = [candidate("a"), candidate("b")];
    expect(ids(rankCandidates(list, { ...base, excludeIds: new Set(["a"]) }))).toEqual(["b"]);
  });

  it("breaks ties by date then id, whatever the input order", () => {
    const sameScore = { publishedAt: "2026-09-01T00:00:00Z" };
    const list = [candidate("b", sameScore), candidate("a", sameScore), candidate("c", { publishedAt: "2026-09-02T00:00:00Z" })];
    const expected = ["c", "a", "b"];
    expect(ids(rankCandidates(list, base))).toEqual(expected);
    expect(ids(rankCandidates([...list].reverse(), base))).toEqual(expected);
  });

  it("keeps the best `limit` (5 by default)", () => {
    const list = Array.from({ length: 8 }, (_, i) => candidate(`c${i}`));
    expect(rankCandidates(list, base)).toHaveLength(5);
    expect(rankCandidates(list, { ...base, limit: 2 })).toHaveLength(2);
  });
});

describe("rankCandidates, domains", () => {
  const interests: RankOptions["interests"] = ["société", "sport", "cinéma"];

  it("puts the learner's domains before fresher contents outside them", () => {
    const list = [
      candidate("news", { topics: ["économie"] }),
      candidate("unknown"),
      candidate("sport", { topics: ["sport"], publishedAt: "2026-10-09T08:00:00Z" }),
    ];
    expect(ids(rankCandidates(list, base))[0]).not.toBe("sport");
    expect(ids(rankCandidates(list, { ...base, interests }))).toEqual(["sport", "unknown", "news"]);
  });

  it("holds back politics the learner did not choose, even mixed with a chosen domain", () => {
    const list = [candidate("a", { topics: ["société", "politique"] }), candidate("b", { topics: ["cinéma"] })];
    expect(ids(rankCandidates(list, { ...base, interests }))).toEqual(["b", "a"]);
    expect(ids(rankCandidates(list, { ...base, interests: [...interests, "politique"] }))).toEqual(["a", "b"]);
  });

  it("puts the domain of the day forward", () => {
    const list = [candidate("a", { topics: ["société"] }), candidate("b", { topics: ["cinéma"] })];
    expect(ids(rankCandidates(list, { ...base, interests, featuredTopic: "cinéma" }))).toEqual(["b", "a"]);
  });

  it("keeps the level first at equal freshness", () => {
    const list = [candidate("a", { topics: ["sport"], difficulty: "C1" }), candidate("b", { topics: ["économie"] })];
    expect(ids(rankCandidates(list, { ...base, interests }))).toEqual(["b", "a"]);
  });
});

describe("rankCandidates, vocabulary at A1–A2", () => {
  // Hand-written Italian list: the first forms are the most frequent.
  const ranks = buildRanks("it", ["il", "la", "di", "e", "un", "è", "in", "che", "casa", "grande", "pane", "mangio", "oggi", "bello"]);
  const frequency = { language: "it", ranks } as const;
  const easy = { title: "La casa è grande", summary: "Oggi la casa è bella e il pane è in casa di un amico che mangio" };
  const hard = { title: "Parlamento approva", summary: "Il parlamento approva definitivamente la riforma costituzionale dopo mesi di dibattito acceso" };
  const a1: RankOptions = { ...base, level: "A1", frequency, traitsOf: () => ({}) };

  it("puts the better covered content first at the same source level", () => {
    const list = [candidate("hard", { ...hard, difficulty: "A1" }), candidate("easy", { ...easy, difficulty: "A1" })];
    expect(ids(rankCandidates(list, a1))).toEqual(["easy", "hard"]);
    expect(ids(rankCandidates(list, { ...a1, level: "A2" }))).toEqual(["easy", "hard"]);
    // Without the frequencies the order is the usual one (tie broken by id).
    expect(ids(rankCandidates(list, { ...a1, frequency: undefined }))).toEqual(["easy", "hard"].sort());
  });

  it("never puts it ahead of a content of a better level", () => {
    const list = [candidate("hard-fit", { ...hard, difficulty: "A1" }), candidate("easy-far", { ...easy, difficulty: "A2" })];
    expect(ids(rankCandidates(list, a1))).toEqual(["hard-fit", "easy-far"]);
  });

  it("gives a bonus to sources made for learners", () => {
    const traitsOf = (key: string | null | undefined) => (key === "fr-explained" ? { instructionLanguage: "fr" as const } : key === "kids" ? { audience: "children" as const } : {});
    const same = { ...hard, difficulty: "A1" as const };
    const list = [candidate("plain", { ...same, sourceKey: "plain" }), candidate("fr", { ...same, sourceKey: "fr-explained" }), candidate("kids", { ...same, sourceKey: "kids" })];
    expect(ids(rankCandidates(list, { ...a1, traitsOf }))).toEqual(["fr", "kids", "plain"]);
    // Not for a source taught in the studied language, nor for a candidate without a source key.
    expect(ids(rankCandidates([candidate("b", { ...same }), candidate("a", { ...same, sourceKey: "plain" })], { ...a1, traitsOf }))).toEqual(["a", "b"]);
  });

  it("changes nothing from B1 up", () => {
    const list = [candidate("hard", { ...hard, sourceKey: "kids" }), candidate("easy", { ...easy })];
    const traitsOf = () => ({ audience: "children" as const });
    for (const level of ["B1", "B2", "C1", "C2"] as const) {
      const without = rankCandidates(list, { ...base, level });
      expect(rankCandidates(list, { ...base, level, frequency, traitsOf })).toEqual(without);
    }
  });

  it("keeps the vocabulary terms under one CEFR level", () => {
    // A well covered content one level away loses to a badly covered one at the right level, even with the bonus.
    const list = [candidate("far-easy", { ...easy, difficulty: "A2", sourceKey: "kids" }), candidate("fit-hard", { ...hard, difficulty: "A1" })];
    const traitsOf = (key: string | null | undefined) => (key === "kids" ? { audience: "children" as const } : {});
    expect(ids(rankCandidates(list, { ...a1, traitsOf }))[0]).toBe("fit-hard");
  });
});

describe("diversePicks", () => {
  const ids = (list: CandidateContent[]) => list.map((c) => c.id);

  it("keeps the best first, then prefers another type, then another source", () => {
    const ranked = [
      candidate("a1", { type: "article", sourceName: "ANSA" }),
      candidate("a2", { type: "article", sourceName: "ANSA" }),
      candidate("a3", { type: "article", sourceName: "Il Post" }),
      candidate("p1", { type: "podcast", sourceName: "ANSA" }),
      candidate("v1", { type: "video", sourceName: "Rai" }),
    ];
    expect(ids(diversePicks(ranked))).toEqual(["a1", "v1", "p1"]);
  });

  it("falls back to another source of the same type, in ranking order", () => {
    const ranked = [
      candidate("a1", { sourceName: "ANSA" }),
      candidate("a2", { sourceName: "ANSA" }),
      candidate("a3", { sourceName: "Il Post" }),
      candidate("a4", { sourceName: "Il Post" }),
    ];
    expect(ids(diversePicks(ranked))).toEqual(["a1", "a3", "a2"]);
  });

  it("varies the main domains", () => {
    const ranked = [
      candidate("s1", { topics: ["société"] }),
      candidate("s2", { topics: ["société"] }),
      candidate("c1", { topics: ["cinéma"] }),
      candidate("sp1", { topics: ["sport"] }),
    ];
    expect(ids(diversePicks(ranked))).toEqual(["s1", "c1", "sp1"]);
  });

  it("keeps a place for the reserved content, even out of the ranking", () => {
    const ranked = [candidate("a1"), candidate("a2"), candidate("a3")];
    expect(ids(diversePicks(ranked, 3, candidate("sport")))).toEqual(["a1", "sport", "a2"]);
    expect(ids(diversePicks(ranked, 3, ranked[0]))).toEqual(["a1", "a2", "a3"]);
    expect(ids(diversePicks(ranked, 3, ranked[2]))).toEqual(["a1", "a3", "a2"]);
  });

  it("returns what there is when fewer candidates are left", () => {
    expect(ids(diversePicks([candidate("a1")]))).toEqual(["a1"]);
    expect(diversePicks([])).toEqual([]);
  });
});
