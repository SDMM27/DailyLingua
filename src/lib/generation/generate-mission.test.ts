import { describe, expect, it } from "vitest";
import type { ContentType, Language } from "@/lib/schemas/common";
import type {
  CandidateContent,
  ExerciseGenerator,
  GenerationMeta,
  GenerationRequest,
} from "@/lib/schemas/generation";
import { isSourceReadable } from "@/lib/content/policy";
import type { SourceAccess } from "@/lib/schemas/content";
import type { Preferences, Topic } from "@/lib/schemas/preferences";
import { GenerationError } from "./errors";
import { productionTargetLength } from "./plan-activities";
import { buildRanks } from "@/lib/domain/frequency";
import { buildUserMessage } from "./prompt";
import { topicOfTheWeek } from "@/lib/domain/topic-mix";
import { buildSessionRequest, CHOICE_UNAVAILABLE, generateMission, planSession, proposeContents, type MissionStore, type PlannedSession } from "./generate-mission";
import { createTemplateGenerator } from "./template-generator";

const NOW = new Date("2026-10-13T12:00:00Z");

const preferences: Preferences = {
  goals: [
    { language: "it", level: "B1", targetLevel: "B2", focus: "", purpose: "general", weight: 10, days: [1, 2, 3, 4, 5, 6, 7], topics: ["société"], contentTypes: ["article"] },
    { language: "es", level: "A2", targetLevel: "B1", focus: "oral", purpose: "conversational", weight: 10, days: [1, 2, 3, 4, 5, 6, 7], topics: ["société"], contentTypes: ["article"] },
  ],
  dailyMinutes: 20,
  difficulty: "matched",
  generationTime: "07:00",
  timeZone: "Europe/Paris",
  showStreak: true,
  musicStyles: [],
  speechConsent: false,
};

function content(language: Language, n: number, overrides: Partial<CandidateContent> = {}): CandidateContent {
  return {
    id: `${language}-${n}`,
    type: "article",
    title: `Titre ${language} ${n}`,
    summary: "Résumé",
    sourceName: "Source",
    difficulty: "B1",
    durationMinutes: 4,
    categories: [],
    topics: [],
    publishedAt: "2026-10-13T08:00:00Z",
    ...overrides,
  };
}

interface Calls {
  completed: { missionId: string; sessions: PlannedSession[]; meta: GenerationMeta }[];
  failed: { missionId: string; error: string }[];
  candidateQueries: { language: Language; contentTypes?: ContentType[]; topics?: Topic[]; levels?: string[] }[];
  usedSince: string[];
  /** Budget (minutes) of each `claim`. */
  claims: number[];
}

function memoryStore(
  options: {
    prefs?: Preferences | null;
    pools?: Partial<Record<Language, CandidateContent[]>>;
    archive?: Partial<Record<Language, CandidateContent[]>>;
    used?: string[];
    refused?: string[];
    claim?: { status: "generating" | "ready" | "failed"; claimed: boolean };
    completeError?: Error;
    /** Access level of the source of a content, by content id (default: free). The source id is `src-<content id>`. */
    sourceAccess?: Record<string, SourceAccess>;
    /** Paid sources the user declared (source ids). */
    declared?: string[];
    /** Domains asked for the mission, by language. */
    requests?: Partial<Record<Language, Topic>>;
  } = {},
) {
  const calls: Calls = { completed: [], failed: [], candidateQueries: [], usedSince: [], claims: [] };
  const pools = options.pools ?? { it: [content("it", 1), content("it", 2)], es: [content("es", 1)] };
  const store: MissionStore = {
    async getPreferences() {
      return options.prefs === undefined ? preferences : options.prefs;
    },
    async listCandidates(language, { contentTypes, topics, ids, levels, declaredSourceIds }) {
      calls.candidateQueries.push({ language, contentTypes, topics, levels });
      // `archive`: only reachable by id, like a content older than the newest ones.
      return [...(pools[language] ?? []), ...(ids ? (options.archive?.[language] ?? []) : [])]
        .filter((c) => !ids || ids.includes(c.id))
        .filter((c) => !levels || levels.includes(c.difficulty))
        .filter((c) => !topics || c.topics.some((t) => topics.includes(t)))
        .filter((c) =>
          isSourceReadable({ id: `src-${c.id}`, access: options.sourceAccess?.[c.id] ?? "free" }, declaredSourceIds),
        );
    },
    async listMissionRequests() {
      return options.requests ?? {};
    },
    async listDeclaredSourceIds() {
      return options.declared ?? [];
    },
    async listUsedContentIds(_userId, since) {
      calls.usedSince.push(since);
      return options.used ?? [];
    },
    async listRefusedContentIds() {
      return options.refused ?? [];
    },
    async claim(_userId, _date, budgetMinutes) {
      calls.claims.push(budgetMinutes);
      return { missionId: "m1", ...(options.claim ?? { status: "generating", claimed: true }) };
    },
    async complete(missionId, sessions, meta) {
      if (options.completeError) throw options.completeError;
      calls.completed.push({ missionId, sessions, meta });
    },
    async fail(missionId, error) {
      calls.failed.push({ missionId, error });
    },
  };
  return { store, calls };
}

/** A well-behaved model: first candidate, one question, three expressions. */
function aiGenerator(): ExerciseGenerator & { requests: GenerationRequest[] } {
  const requests: GenerationRequest[] = [];
  return {
    name: "claude",
    requests,
    async generate(request) {
      requests.push(request);
      return {
        source: "ai",
        model: "claude-test",
        promptVersion: "v1",
        usage: { inputTokens: 100, outputTokens: 50 },
        sessions: request.sessions.map((s) => ({
          language: s.language,
          candidateIndex: 0,
          questions: [{ prompt: "Domanda?", options: ["a", "b", "c"], answerIndex: 0, explanation_fr: "Perché." }],
          expressions: ["uno", "due", "tre"].map((text) => ({ text, translation_fr: "t", example: "e", note_fr: "" })),
          production: { prompt: "Scrivi.", hints_fr: ["x", "y"] },
        })),
      };
    },
  };
}

const throwing = (error: unknown): ExerciseGenerator => ({
  name: "claude",
  async generate() {
    throw error;
  },
});

const run = (
  store: MissionStore,
  generator: ExerciseGenerator,
  extra: { fallback?: ExerciseGenerator } = {},
) =>
  generateMission({ userId: "u1", date: "2026-10-13", store, generator, now: () => NOW, ...extra });

const total = (session: PlannedSession) => session.activities.reduce((sum, a) => sum + a.estimatedMinutes, 0);

describe("generateMission", () => {
  describe("source access", () => {
    const pools = { it: [content("it", 1), content("it", 2)], es: [content("es", 1)] };

    it("never selects a content from a source the user cannot read", async () => {
      const { store, calls } = memoryStore({ pools, sourceAccess: { "it-1": "metered", "it-2": "paywalled" } });
      const generator = aiGenerator();
      // Italian has nothing readable left: only Spanish is proposed.
      expect(await run(store, generator)).toMatchObject({ status: "ready" });
      expect(calls.completed[0].sessions.map((s) => s.language)).toEqual(["es"]);
    });

    it("selects a paid content once the user declared its source", async () => {
      const { store, calls } = memoryStore({
        pools,
        sourceAccess: { "it-1": "metered", "it-2": "paywalled" },
        declared: ["src-it-1", "src-it-2"],
      });
      await run(store, aiGenerator());
      expect(calls.completed[0].sessions.map((s) => s.language)).toEqual(["it", "es"]);
    });

    it("declaring one source does not open the others", async () => {
      const { store, calls } = memoryStore({
        pools,
        sourceAccess: { "it-1": "metered", "it-2": "metered" },
        declared: ["src-it-1"],
      });
      await run(store, aiGenerator());
      expect(calls.completed[0].sessions.map((s) => s.language)).toEqual(["it", "es"]);
      expect(calls.completed[0].sessions[0].contentId).toBe("it-1");
    });

    it("yields no-content when the only content is metered", async () => {
      const { store, calls } = memoryStore({ pools: { it: [content("it", 1)] }, sourceAccess: { "it-1": "metered" } });
      expect(await run(store, aiGenerator())).toEqual({ status: "no-content" });
      expect(calls.failed).toHaveLength(1);
    });
  });

  describe("requested domain", () => {
    const pools = {
      it: [content("it", 1), content("it", 2, { topics: ["sport"] }), content("it", 3, { topics: ["sport", "culture"] })],
      es: [content("es", 1)],
    };

    it("prefers the contents of the domain asked for that language", async () => {
      const { store, calls } = memoryStore({ pools, requests: { it: "sport" } });
      const generator = aiGenerator();
      await run(store, generator);
      expect(generator.requests[0].sessions[0].candidates.map((c) => c.id).sort()).toEqual(["it-2", "it-3"]);
      expect(["it-2", "it-3"]).toContain(calls.completed[0].sessions[0].contentId);
      // Another language without a request is untouched.
      expect(generator.requests[0].sessions[1].candidates.map((c) => c.id)).toEqual(["es-1"]);
    });

    it("never sends the domains of the candidates to the model", async () => {
      const { store } = memoryStore({ pools, requests: { it: "sport" } });
      const generator = aiGenerator();
      await run(store, generator);
      expect(buildUserMessage(generator.requests[0])).not.toContain("sport");
    });

    it("falls back to every content when the domain has none", async () => {
      const { store, calls } = memoryStore({ pools, requests: { it: "voyage" } });
      const generator = aiGenerator();
      expect(await run(store, generator)).toMatchObject({ status: "ready" });
      expect(generator.requests[0].sessions[0].candidates.map((c) => c.id).sort()).toEqual(["it-1", "it-2", "it-3"]);
      expect(calls.completed[0].sessions.map((s) => s.language)).toEqual(["it", "es"]);
    });

    it("falls back when the contents of the domain are all excluded or at the wrong level", async () => {
      const far = { it: [content("it", 1), content("it", 2, { topics: ["sport"], difficulty: "C2" })] };
      const { store } = memoryStore({ pools: far, requests: { it: "sport" } });
      const generator = aiGenerator();
      await run(store, generator);
      expect(generator.requests[0].sessions[0].candidates.map((c) => c.id).sort()).toEqual(["it-1", "it-2"]);
      const used = memoryStore({ pools, requests: { it: "sport" }, used: ["it-2", "it-3"] });
      const g2 = aiGenerator();
      await run(used.store, g2);
      expect(g2.requests[0].sessions[0].candidates.map((c) => c.id)).toEqual(["it-1"]);
    });

    it("changes nothing without a request, and still writes the mission when the requests cannot be read", async () => {
      const plain = memoryStore({ pools });
      const g1 = aiGenerator();
      await run(plain.store, g1);
      expect(g1.requests[0].sessions[0].candidates.map((c) => c.id).sort()).toEqual(["it-1", "it-2", "it-3"]);

      const broken = memoryStore({ pools, requests: { it: "sport" } });
      broken.store.listMissionRequests = async () => {
        throw new Error("boom");
      };
      const g2 = aiGenerator();
      expect(await run(broken.store, g2)).toMatchObject({ status: "ready" });
      expect(g2.requests[0].sessions[0].candidates).toHaveLength(3);
    });
  });

  it("proposes the learner's domains even when political news fills the newest contents", async () => {
    const news = Array.from({ length: 30 }, (_, i) => content("it", i, { topics: ["politique"] }));
    const light = content("it", 99, { topics: ["sport"], publishedAt: "2026-10-08T08:00:00Z" });
    const prefs: Preferences = { ...preferences, goals: [{ ...preferences.goals[0], topics: ["sport", "cinéma"] }] };
    const { store } = memoryStore({ prefs });
    // A store that applies the limit, newest first, as the database does.
    store.listCandidates = async (_language, { topics, limit }) =>
      [...news, light].filter((c) => !topics || c.topics.some((t) => topics.includes(t))).slice(0, limit);
    const generator = aiGenerator();
    await run(store, generator);
    expect(generator.requests[0].sessions[0].candidates[0].id).toBe("it-99");
  });

  it("writes the sessions in preference order, filling each share", async () => {
    const { store, calls } = memoryStore();
    const generator = aiGenerator();
    expect(await run(store, generator)).toEqual({ status: "ready", missionId: "m1", source: "ai" });

    const [done] = calls.completed;
    expect(done.sessions.map((s) => s.language)).toEqual(["it", "es"]);
    expect(done.sessions.map(total)).toEqual([10, 10]);
    expect(done.sessions[0].questions[0].id).toBe("it-q1");
    expect(done.sessions[0].activities.map((a) => a.kind)).toEqual(["reading", "comprehension", "vocabulary", "writing"]);
    expect(done.meta).toMatchObject({
      source: "ai",
      model: "claude-test",
      promptVersion: "v1",
      inputTokens: 100,
      outputTokens: 50,
      fallbackReason: null,
    });
    expect(generator.requests[0].sessions.map((s) => s.topics)).toEqual([["société"], ["société"]]);
    expect(generator.requests[0].sessions.map((s) => s.productionMode)).not.toContain(undefined);
    expect(calls.failed).toEqual([]);
    expect(calls.usedSince).toEqual(["2026-09-13"]);
  });

  it("passes each goal's purpose to the generator", async () => {
    const { store } = memoryStore();
    const generator = aiGenerator();
    await run(store, generator);
    expect(generator.requests[0].sessions.map((s) => [s.language, s.purpose])).toEqual([
      ["it", "general"],
      ["es", "conversational"],
    ]);
  });

  it("gives each language its own topics and content types", async () => {
    const prefs: Preferences = {
      ...preferences,
      goals: [
        { ...preferences.goals[0], topics: ["économie"], contentTypes: ["article"] },
        { ...preferences.goals[1], topics: ["cinéma", "gastronomie"], contentTypes: ["podcast"] },
      ],
    };
    const pools = {
      it: [content("it", 1)],
      es: [content("es", 1, { type: "podcast" })],
    };
    const { store, calls } = memoryStore({ prefs, pools });
    const generator = aiGenerator();
    await run(store, generator);
    expect(generator.requests[0].sessions.map((s) => [s.language, s.topics])).toEqual([
      ["it", ["économie"]],
      ["es", ["cinéma", "gastronomie"]],
    ]);
    // The queries with levels look further for the day's domain (none of these contents has one).
    expect(calls.candidateQueries.filter((q) => !q.levels)).toEqual([
      { language: "it", contentTypes: ["article"] },
      { language: "it", contentTypes: ["article"], topics: ["économie"] },
      { language: "es", contentTypes: ["podcast"] },
      { language: "es", contentTypes: ["podcast"], topics: ["cinéma"] },
      { language: "es", contentTypes: ["podcast"], topics: ["gastronomie"] },
    ]);
  });

  it("opens a session with the quiz when words are due in its language", async () => {
    const { store, calls } = memoryStore();
    const asked: [string, string, string][] = [];
    const withDue: MissionStore = {
      ...store,
      async countDueWords(userId, language, date) {
        asked.push([userId, language, date]);
        return language === "it" ? 8 : 0;
      },
    };
    await run(withDue, aiGenerator());
    const [it, es] = calls.completed[0].sessions;
    expect(it.activities[0].kind).toBe("recall");
    expect(es.activities.some((a) => a.kind === "recall")).toBe(false);
    expect(asked).toContainEqual(["u1", "it", "2026-10-13"]);
  });

  it("plans no quiz when the store cannot count due words", async () => {
    const { store, calls } = memoryStore();
    await run(store, aiGenerator());
    expect(calls.completed[0].sessions.flatMap((s) => s.activities).some((a) => a.kind === "recall")).toBe(false);
  });

  it("tells the model the production time and sizes the task from the final plan", async () => {
    const { store, calls } = memoryStore();
    const generator = aiGenerator();
    await run(store, generator);
    for (const [i, request] of generator.requests[0].sessions.entries()) {
      const session = calls.completed[0].sessions[i];
      const production = session.activities.at(-1)!;
      expect(request.productionMinutes).toBeGreaterThan(0);
      expect(request.productionMinutes).toBeLessThanOrEqual(request.minutes);
      expect(session.production.targetLength).toBe(
        productionTargetLength(
          session.production.mode as "writing" | "spoken",
          production.estimatedMinutes,
          request.productionLevel ?? request.level,
        ),
      );
    }
  });

  it("plans a spoken session: a writing activity of up to 10 minutes, sized from the mode", () => {
    const planned = planSession(
      {
        language: "it",
        content: content("it", 1),
        questions: [],
        expressions: [],
        production: { mode: "spoken", prompt: "Scrivi.", hints: [] },
      },
      40,
      { level: "B1", dueWords: 0 },
    );
    expect(planned.activities.at(-1)).toMatchObject({ kind: "writing", title: "Écrire puis dire à voix haute", estimatedMinutes: 10 });
    expect(planned.production).toMatchObject({ mode: "spoken", targetLength: productionTargetLength("spoken", 10, "B1") });
    expect(planned.production.targetLength).toBe("45–60 mots");
  });

  it("falls back to the template when the generator throws", async () => {
    const { store, calls } = memoryStore();
    const logs: string[] = [];
    const outcome = await generateMission({
      userId: "u1",
      date: "2026-10-13",
      store,
      generator: throwing(new GenerationError("timeout", "Claude : délai dépassé")),
      now: () => NOW,
      log: (m) => logs.push(m),
    });
    expect(outcome).toEqual({ status: "ready", missionId: "m1", source: "template" });
    const { meta, sessions } = calls.completed[0];
    expect(meta).toMatchObject({ source: "template", model: "template", promptVersion: null, inputTokens: null });
    expect(meta.fallbackReason).toBe("timeout: Claude : délai dépassé");
    expect(sessions.map(total)).toEqual([10, 10]);
    expect(sessions[0].activities.map((a) => a.kind)).toEqual(["reading", "writing"]);
    expect(logs.length).toBeGreaterThan(0);
  });

  it("falls back when the output is unusable", async () => {
    const { store, calls } = memoryStore();
    const bad: ExerciseGenerator = {
      name: "claude",
      async generate(request) {
        const result = await aiGenerator().generate(request);
        return { ...result, sessions: result.sessions.map((s) => ({ ...s, expressions: [] })) };
      },
    };
    expect(await run(store, bad)).toMatchObject({ status: "ready", source: "template" });
    expect(calls.completed[0].meta.fallbackReason).toMatch(/^invalid_output:/);
  });

  it("truncates a long fallback reason and handles plain errors", async () => {
    const { store, calls } = memoryStore();
    await run(store, throwing(new Error("x".repeat(500))));
    expect(calls.completed[0].meta.fallbackReason).toHaveLength(300);
    expect(calls.completed[0].meta.fallbackReason?.startsWith("error: ")).toBe(true);
  });

  it("does not retry when the generator is already the template", async () => {
    const { store, calls } = memoryStore();
    const template = createTemplateGenerator();
    const broken: ExerciseGenerator = { name: "template", generate: () => Promise.reject(new Error("nope")) };
    expect(await run(store, broken, { fallback: template })).toMatchObject({ status: "failed", missionId: "m1" });
    expect(calls.failed).toHaveLength(1);
    expect(calls.completed).toEqual([]);
  });

  it("reports missions it did not claim", async () => {
    const generator = aiGenerator();
    for (const [claim, expected] of [
      [{ status: "ready", claimed: false }, { status: "ready", missionId: "m1", source: null }],
      [{ status: "generating", claimed: false }, { status: "pending", missionId: "m1" }],
      [{ status: "failed", claimed: false }, { status: "failed", missionId: "m1", reason: "attempts_exhausted" }],
    ] as const) {
      const { store, calls } = memoryStore({ claim });
      expect(await run(store, generator)).toEqual(expected);
      expect(calls.completed).toEqual([]);
      expect(calls.candidateQueries).toEqual([]);
    }
    expect(generator.requests).toEqual([]);
  });

  describe("weekdays", () => {
    // 2026-10-13 is a Tuesday. Italian: Monday and Tuesday (10 min); Spanish: Wednesday only (15 min).
    const week: Preferences = {
      ...preferences,
      goals: [
        { ...preferences.goals[0], days: [1, 2], weight: 10 },
        { ...preferences.goals[1], days: [3], weight: 15 },
      ],
    };

    it("makes no mission on a rest day: no claim, no model call", async () => {
      const { store, calls } = memoryStore({ prefs: { ...week, goals: [{ ...week.goals[0], days: [1, 5] }, { ...week.goals[1], days: [3] }] } });
      const generator = aiGenerator();
      expect(await run(store, generator)).toEqual({ status: "rest-day" });
      expect(calls.claims).toEqual([]);
      expect(calls.candidateQueries).toEqual([]);
      expect(calls.completed).toEqual([]);
      expect(generator.requests).toEqual([]);
    });

    it("only plans the languages of the day, with their minutes as the budget", async () => {
      const { store, calls } = memoryStore({ prefs: week });
      const generator = aiGenerator();
      expect(await run(store, generator)).toMatchObject({ status: "ready" });
      expect(calls.claims).toEqual([10]);
      expect(calls.candidateQueries.map((q) => q.language)).not.toContain("es");
      expect(calls.completed[0].sessions.map((s) => s.language)).toEqual(["it"]);
      expect(generator.requests[0].sessions).toHaveLength(1);
      expect(generator.requests[0].sessions[0].minutes).toBe(10);
    });

    it("sums the minutes of the languages of the day", async () => {
      const { store, calls } = memoryStore({ prefs: { ...week, goals: [{ ...week.goals[0], weight: 25 }, { ...week.goals[1], days: [2], weight: 15 }] } });
      const generator = aiGenerator();
      await run(store, generator);
      expect(calls.claims).toEqual([40]);
      expect(generator.requests[0].sessions.map((s) => s.minutes)).toEqual([25, 15]);
    });

    it("keeps a language's production mode tied to its position in the whole list", async () => {
      const everyDay = [1, 2, 3, 4, 5, 6, 7];
      const both = { ...preferences, goals: preferences.goals.map((g) => ({ ...g, days: everyDay })) };
      const first = aiGenerator();
      await run(memoryStore({ prefs: both }).store, first);
      // Spanish alone that day (Italian rests): it keeps position 1, hence the other mode than Italian had.
      const alone = { ...both, goals: [{ ...both.goals[0], days: [1] }, both.goals[1]] };
      const second = aiGenerator();
      await run(memoryStore({ prefs: alone }).store, second);
      expect(second.requests[0].sessions[0].language).toBe("es");
      expect(second.requests[0].sessions[0].productionMode).toBe(first.requests[0].sessions[1].productionMode);
    });
  });

  it("needs preferences", async () => {
    const { store } = memoryStore({ prefs: null });
    expect(await run(store, aiGenerator())).toEqual({ status: "no-preferences" });
  });

  it("gives the whole budget to the languages that have content", async () => {
    const { store, calls } = memoryStore({ pools: { it: [content("it", 1)] } });
    const generator = aiGenerator();
    await run(store, generator);
    const { sessions } = calls.completed[0];
    expect(sessions.map((s) => s.language)).toEqual(["it"]);
    // The whole share is offered; the plan may use less when every exercise reached its cap.
    expect(generator.requests[0].sessions[0].minutes).toBe(20);
    expect(total(sessions[0])).toBeLessThanOrEqual(20);
  });

  it("retries without the content types when none match", async () => {
    const { store, calls } = memoryStore();
    await run(store, aiGenerator());
    expect(calls.candidateQueries.filter((q) => q.language === "it")).toEqual([
      { language: "it", contentTypes: ["article"] },
      { language: "it", contentTypes: ["article"], topics: ["société"] },
      // No content of the day's domain yet: searched at the learner's levels, then in any type.
      { language: "it", contentTypes: ["article"], topics: ["société"], levels: ["A2", "B1", "B2"] },
      { language: "it", contentTypes: undefined, topics: ["société"], levels: ["A2", "B1", "B2"] },
    ]);

    const empty = memoryStore({ pools: {} });
    await run(empty.store, aiGenerator());
    expect(empty.calls.candidateQueries.slice(0, 3)).toEqual([
      { language: "it", contentTypes: ["article"] },
      { language: "it", contentTypes: ["article"], topics: ["société"] },
      { language: "it", contentTypes: undefined },
    ]);
  });

  it("fails cleanly when there is no content at all", async () => {
    const { store, calls } = memoryStore({ pools: {} });
    expect(await run(store, aiGenerator())).toEqual({ status: "no-content" });
    expect(calls.failed).toEqual([{ missionId: "m1", error: "no content" }]);
  });

  it("excludes contents already used", async () => {
    const { store, calls } = memoryStore({ used: ["it-1"] });
    const generator = aiGenerator();
    await run(store, generator);
    expect(generator.requests[0].sessions[0].candidates.map((c) => c.id)).toEqual(["it-2"]);
    expect(calls.completed[0].sessions[0].contentId).toBe("it-2");

    const allUsed = memoryStore({ used: ["it-1", "it-2", "es-1"] });
    expect(await run(allUsed.store, aiGenerator())).toEqual({ status: "no-content" });
  });

  it("never proposes a content the user declared unreadable", async () => {
    const { store, calls } = memoryStore({ refused: ["it-1"] });
    const generator = aiGenerator();
    await run(store, generator);
    expect(generator.requests[0].sessions[0].candidates.map((c) => c.id)).toEqual(["it-2"]);
    expect(calls.completed[0].sessions[0].contentId).toBe("it-2");

    const allRefused = memoryStore({ refused: ["it-1", "it-2", "es-1"] });
    expect(await run(allRefused.store, aiGenerator())).toEqual({ status: "no-content" });
  });

  it("marks the mission failed when saving throws", async () => {
    const { store, calls } = memoryStore({ completeError: new Error("db down") });
    const outcome = await run(store, aiGenerator());
    expect(outcome).toMatchObject({ status: "failed", missionId: "m1" });
    expect(calls.failed).toEqual([{ missionId: "m1", error: "error: db down" }]);
  });

  it("never leaves the mission generating on unexpected errors", async () => {
    const { store, calls } = memoryStore();
    store.listCandidates = async () => {
      throw new Error("boom");
    };
    expect(await run(store, aiGenerator())).toMatchObject({ status: "failed" });
    expect(calls.failed).toHaveLength(1);
  });
});

describe("vocabulary frequency", () => {
  const frequency = buildRanks("es", ["el", "la", "de", "y", "casa", "grande", "es", "una", "en", "pan"]);
  const teaser = "Una casa grande en la ciudad y el pan de la casa es muy bueno";

  const sessionFor = (level: "A1" | "A2" | "B1" | "B2") =>
    buildSessionRequest({
      goal: { ...preferences.goals[1], level },
      preferences,
      date: "2026-10-13",
      declaredSourceIds: [],
      minutes: 10,
      excludeIds: new Set(),
      now: NOW,
      frequency,
      pool: [content("es", 1, { summary: teaser })],
      productionMode: "writing",
    });

  it("gives the frequent words of the teaser to the model at A1 and A2 only", () => {
    for (const level of ["A1", "A2"] as const) {
      const session = sessionFor(level);
      expect(session.candidates[0].frequentWords).toEqual(["una", "casa", "grande", "en", "la", "y", "el", "pan", "de", "es"]);
      expect(buildUserMessage({ date: "2026-10-13", sessions: [session] })).toContain("frequent words of the teaser: una, casa, grande");
    }
    for (const level of ["B1", "B2"] as const) {
      expect(sessionFor(level).candidates[0].frequentWords).toBeUndefined();
      expect(buildUserMessage({ date: "2026-10-13", sessions: [sessionFor(level)] })).not.toContain("frequent words");
    }
  });

  it("records the coverage of the chosen content in the trace", async () => {
    const { store, calls } = memoryStore({ pools: { it: [content("it", 1)], es: [content("es", 1, { summary: teaser })] } });
    const lists = { it: buildRanks("it", ["il", "la"]), es: frequency };
    await generateMission({
      userId: "u1",
      date: "2026-10-13",
      store,
      generator: aiGenerator(),
      now: () => NOW,
      loadFrequency: async (language) => lists[language as "it" | "es"],
    });
    const { coverage } = calls.completed[0].meta;
    // Italian: "Titre it 1. Résumé" is under 8 words, so not measurable. Spanish: 17 words counted.
    expect(coverage).toEqual([
      { language: "it", contentId: "it-1", top1000: null, top2000: null },
      { language: "es", contentId: "es-1", top1000: expect.any(Number), top2000: expect.any(Number) },
    ]);
    expect(coverage![1].top1000).toBeGreaterThan(0.4);
  });

  it("still writes the mission when a frequency list cannot be read", async () => {
    const { store, calls } = memoryStore();
    const logs: string[] = [];
    const outcome = await generateMission({
      userId: "u1",
      date: "2026-10-13",
      store,
      generator: aiGenerator(),
      now: () => NOW,
      log: (m) => logs.push(m),
      loadFrequency: async () => {
        throw new Error("missing");
      },
    });
    expect(outcome).toMatchObject({ status: "ready" });
    expect(calls.completed[0].meta.coverage).toEqual([]);
    expect(logs.some((m) => m.includes("no frequency list"))).toBe(true);
  });
});

describe("buildSessionRequest production level", () => {
  const build = (goal: Preferences["goals"][number]) =>
    buildSessionRequest({
      goal,
      preferences,
      date: "2026-10-13",
      declaredSourceIds: [],
      minutes: 10,
      excludeIds: new Set(),
      now: NOW,
      pool: [content("it", 1, { difficulty: "B1" }), content("it", 2, { difficulty: "C1" })],
      productionMode: "writing",
    });

  it("defaults to the level", () => {
    expect(build(preferences.goals[0]).productionLevel).toBe("B1");
    expect(build({ ...preferences.goals[0], productionLevel: null }).productionLevel).toBe("B1");
  });

  it("carries the production level without changing the choice of candidates", () => {
    const plain = build(preferences.goals[0]);
    const withProduction = build({ ...preferences.goals[0], productionLevel: "C1" });
    expect(withProduction.productionLevel).toBe("C1");
    expect(withProduction.candidates).toEqual(plain.candidates);
    expect(withProduction.level).toBe("B1");
  });
});

describe("content choice", () => {
  const pools = {
    it: [
      content("it", 1, { sourceName: "ANSA" }),
      content("it", 2, { sourceName: "ANSA" }),
      content("it", 3, { type: "podcast", sourceName: "Il Post" }),
      content("it", 4, { type: "video", sourceName: "Rai" }),
    ],
    es: [content("es", 1)],
  };

  it("proposes up to three varied contents per language worked today, the best first", async () => {
    const { store, calls } = memoryStore({ pools });
    const proposals = await proposeContents({ userId: "u1", date: "2026-10-13", store, now: () => NOW });
    expect(proposals.map((p) => [p.language, p.options.map((o) => o.id)])).toEqual([
      ["it", ["it-1", "it-3", "it-4"]],
      ["es", ["es-1"]],
    ]);
    expect(proposals[0].options[0]).toEqual({
      id: "it-1", type: "article", title: "Titre it 1", sourceName: "ANSA", difficulty: "B1", durationMinutes: 4, topics: [],
    });
    // Reading only: nothing is claimed.
    expect(calls.claims).toEqual([]);
  });

  it("recommends a video first at every level, even when the newest contents hold none", async () => {
    for (const level of ["A1", "A2", "B1", "B2", "C1", "C2"] as const) {
      const goal = { ...preferences.goals[1], level, contentTypes: ["article", "podcast", "video"] as const };
      const articles = Array.from({ length: 40 }, (_, i) => content("es", i, { difficulty: level }));
      // One level away: a language may have no channel at the learner's exact level.
      const near = level === "A1" ? "A2" : level === "C2" ? "C1" : level;
      const all = [...articles, content("es", 99, { type: "video", difficulty: near, publishedAt: "2026-10-01T08:00:00Z" })];
      const { store } = memoryStore({ prefs: { ...preferences, goals: [{ ...goal, contentTypes: [...goal.contentTypes] }] } });
      store.listCandidates = async (_language, { contentTypes, topics, levels, limit }) =>
        all
          .filter((c) => !contentTypes || contentTypes.includes(c.type))
          .filter((c) => !topics || c.topics.some((t) => topics.includes(t)))
          .filter((c) => !levels || levels.includes(c.difficulty))
          .slice(0, limit);
      const [es] = await proposeContents({ userId: "u1", date: "2026-10-13", store, now: () => NOW });
      expect(es.options[0].id).toBe("es-99");
      expect(es.options.length).toBeGreaterThan(1);
    }
  });

  it("never puts a video first for a learner who left videos out, nor one far from their level", async () => {
    const video = content("it", 50, { type: "video", difficulty: "B1" });
    const { store } = memoryStore({ pools: { ...pools, it: [...pools.it, video] } }); // articles only
    const [it1] = await proposeContents({ userId: "u1", date: "2026-10-13", store, now: () => NOW });
    expect(it1.options[0].type).toBe("article");
    const hard = memoryStore({
      prefs: { ...preferences, goals: [{ ...preferences.goals[0], contentTypes: ["article", "video"] }] },
      pools: { it: [...pools.it.filter((c) => c.type !== "video"), { ...video, difficulty: "C2" }] },
    });
    const [it2] = await proposeContents({ userId: "u1", date: "2026-10-13", store: hard.store, now: () => NOW });
    expect(it2.options[0].type).toBe("article");
  });

  it("does not put a video outside the learner's domains before a content of theirs", async () => {
    const goal = { ...preferences.goals[0], topics: ["sport"] as Topic[], contentTypes: ["article" as const, "video" as const] };
    const sport = content("it", 1, { topics: ["sport"] });
    const politics = content("it", 2, { type: "video", topics: ["politique"] });
    const { store } = memoryStore({ prefs: { ...preferences, goals: [goal] }, pools: { it: [politics, sport] } });
    const [it1] = await proposeContents({ userId: "u1", date: "2026-10-13", store, now: () => NOW });
    expect(it1.options[0].id).toBe("it-1");
  });

  it("follows the week: a podcast to listen to, a text on lesson day, and a video when there is neither", async () => {
    const goal = { ...preferences.goals[0], days: [1, 2, 3, 4, 5, 6, 7], contentTypes: ["article" as const, "video" as const, "podcast" as const] };
    const all = [content("it", 1), content("it", 2, { type: "video" }), content("it", 3, { type: "podcast" })];
    const lead = async (studyDates: string[], pool = all) => {
      const { store } = memoryStore({ prefs: { ...preferences, goals: [goal] }, pools: { it: pool } });
      const [it] = await proposeContents({ userId: "u1", date: "2026-10-14", store, now: () => NOW, studyDates: { it: studyDates } });
      return [it.act, it.options[0].type];
    };
    expect(await lead([])).toEqual(["watch", "video"]);
    expect(await lead(["2026-10-12"])).toEqual(["listen", "podcast"]);
    expect(await lead(["2026-10-12", "2026-10-13"])).toEqual(["lesson", "article"]);
    expect(await lead(["2026-10-12"], all.slice(0, 2))).toEqual(["listen", "video"]);
  });

  it("puts the video of the week's domain before a better ranked one", async () => {
    const goal = { ...preferences.goals[0], topics: ["sport", "cinéma"] as Topic[], contentTypes: ["article" as const, "video" as const] };
    const week = topicOfTheWeek(goal.topics, "2026-10-13")!;
    const other = week === "sport" ? "cinéma" : "sport";
    const it1 = content("it", 1, { type: "video", topics: [other], difficulty: "B1" });
    const it2 = content("it", 2, { type: "video", topics: [week], difficulty: "B2", publishedAt: "2026-09-01T08:00:00Z" });
    const { store } = memoryStore({ prefs: { ...preferences, goals: [goal] }, pools: { it: [it1, it2] } });
    const [it] = await proposeContents({ userId: "u1", date: "2026-10-13", store, now: () => NOW });
    expect(it.options[0].id).toBe("it-2");
  });

  it("offers three videos of the subject chosen for the week, completed when there are fewer", async () => {
    const goal = { ...preferences.goals[0], topics: ["sport", "culture"] as Topic[], contentTypes: ["article" as const, "video" as const] };
    const video = (n: number, topic: Topic) => content("it", n, { type: "video", topics: [topic], difficulty: "B1", sourceName: "S" });
    const propose = async (pool: CandidateContent[]) => {
      const { store } = memoryStore({ prefs: { ...preferences, goals: [goal] }, pools: { it: pool }, requests: { it: "cinéma" } });
      return (await proposeContents({ userId: "u1", date: "2026-10-13", store, now: () => NOW }))[0];
    };
    const others = [video(1, "sport"), video(2, "culture"), content("it", 3, { topics: ["cinéma"] })];
    const full = await propose([...others, video(4, "cinéma"), video(5, "cinéma"), video(6, "cinéma")]);
    expect(full.subject).toBe("cinéma");
    expect(full.options.map((o) => o.id).sort()).toEqual(["it-4", "it-5", "it-6"]);
    // The subject before the kind of content: its article comes before the video of another one.
    const few = await propose([...others, video(4, "cinéma")]);
    expect(few.options.map((o) => o.id).slice(0, 2)).toEqual(["it-4", "it-3"]);
    expect(few.options).toHaveLength(3);
    // No video of the subject: its articles, and one video to watch all the same.
    const articles = [7, 8, 9].map((n) => content("it", n, { topics: ["cinéma"], difficulty: "B1" }));
    const none = await propose([video(1, "sport"), video(2, "culture"), ...articles]);
    expect(none.options.map((o) => [o.type, o.topics[0] === "cinéma"])).toEqual([["article", true], ["article", true], ["video", false]]);
  });

  it("completes a rare subject for a learner who accepts articles only", async () => {
    const goal = { ...preferences.goals[0], topics: ["sport"] as Topic[], contentTypes: ["article" as const] };
    const all = [content("it", 1, { topics: ["cinéma"] }), ...[2, 3, 4].map((n) => content("it", n, { topics: ["sport"] }))];
    const { store } = memoryStore({ prefs: { ...preferences, goals: [goal] }, requests: { it: "cinéma" } });
    store.listCandidates = async (_language, { contentTypes, topics, levels }) =>
      all.filter((c) => (!contentTypes || contentTypes.includes(c.type)) && (!topics || c.topics.some((t) => topics.includes(t))) && (!levels || levels.includes(c.difficulty)));
    const [it] = await proposeContents({ userId: "u1", date: "2026-10-13", store, now: () => NOW });
    expect(it.options[0].id).toBe("it-1");
    expect(it.options).toHaveLength(3);
  });

  it("asks to speak on the speaking day", async () => {
    const goal = { ...preferences.goals[0], days: [1, 2, 3, 4, 5, 6, 7] };
    const days = ["2026-10-12", "2026-10-13", "2026-10-14", "2026-10-15"];
    for (const date of ["2026-10-16", "2026-10-17"]) {
      const { store } = memoryStore({ prefs: { ...preferences, goals: [goal] }, pools });
      const generator = aiGenerator();
      await generateMission({ userId: "u1", date, store, generator, now: () => NOW, studyDates: { it: days } });
      expect(generator.requests[0].sessions[0].productionMode).toBe("spoken");
    }
  });

  it("proposes nothing without preferences", async () => {
    const { store } = memoryStore({ prefs: null, pools });
    expect(await proposeContents({ userId: "u1", date: "2026-10-13", store, now: () => NOW })).toEqual([]);
  });

  it("builds the session on the content the learner picked", async () => {
    const { store, calls } = memoryStore({ pools });
    const generator = aiGenerator();
    await generateMission({ userId: "u1", date: "2026-10-13", store, generator, now: () => NOW, choices: { it: "it-3" } });
    expect(generator.requests[0].sessions[0].candidates.map((c) => c.id)).toEqual(["it-3"]);
    expect(calls.completed[0].sessions[0].contentId).toBe("it-3");
    // A language without a choice keeps the usual ranking.
    expect(generator.requests[0].sessions[1].candidates.map((c) => c.id)).toEqual(["es-1"]);
  });

  it("never replaces in silence a pick that is no longer usable", async () => {
    for (const [options, id] of [[{ used: ["it-3"] }, "it-3"], [{}, "gone"]] as const) {
      const { store, calls } = memoryStore({ pools, ...options, used: "used" in options ? [...options.used] : [] });
      const generator = aiGenerator();
      const outcome = await generateMission({ userId: "u1", date: "2026-10-13", store, generator, now: () => NOW, choices: { it: id } });
      expect(outcome).toEqual({ status: "failed", missionId: "m1", reason: CHOICE_UNAVAILABLE });
      expect(calls.failed).toEqual([{ missionId: "m1", error: CHOICE_UNAVAILABLE }]);
      expect(generator.requests).toEqual([]);
    }
  });

  it("builds the session on a content picked outside the newest ones", async () => {
    const { store } = memoryStore({ pools, archive: { it: [content("it", 9, { difficulty: "C2" })] } });
    const generator = aiGenerator();
    await generateMission({ userId: "u1", date: "2026-10-13", store, generator, now: () => NOW, choices: { it: "it-9" } });
    expect(generator.requests[0].sessions[0].candidates.map((c) => c.id)).toEqual(["it-9"]);
  });

  it("puts the content picked in the reading list first, the last pick of a language winning", async () => {
    const { store } = memoryStore({ pools, archive: { it: [content("it", 8), content("it", 9)] } });
    const proposals = await proposeContents({
      userId: "u1", date: "2026-10-13", store, now: () => NOW, pickedIds: ["it-8", "it-9", "unknown"],
    });
    expect(proposals[0].options[0].id).toBe("it-9");
    expect(proposals[0].options).toHaveLength(3);
    expect(proposals.map((p) => p.picked)).toEqual([true, undefined]);
  });

  it("does not put a used content first", async () => {
    const { store } = memoryStore({ pools, used: ["it-3"] });
    const [it] = await proposeContents({ userId: "u1", date: "2026-10-13", store, now: () => NOW, pickedIds: ["it-3"] });
    expect(it.picked).toBeUndefined();
    expect(it.options.map((o) => o.id)).not.toContain("it-3");
  });

  it("looks further for the day's domain when its newest contents do not suit the learner", async () => {
    const goal = { ...preferences.goals[0], topics: ["sport"] as Topic[] }; // B1, articles
    const sport = (n: number, overrides: Partial<CandidateContent>) => content("it", n, { topics: ["sport"], ...overrides });
    const tooHard = Array.from({ length: 40 }, (_, i) => sport(i + 10, { difficulty: "C2" }));
    for (const suitable of [sport(1, {}), sport(2, { type: "podcast" })]) {
      const all = [...tooHard, content("it", 3), suitable]; // newest first
      const { store } = memoryStore({ prefs: { ...preferences, goals: [goal] } });
      store.listCandidates = async (_language, { contentTypes, topics, levels, limit }) =>
        all
          .filter((c) => !contentTypes || contentTypes.includes(c.type))
          .filter((c) => !topics || c.topics.some((t) => topics.includes(t)))
          .filter((c) => !levels || levels.includes(c.difficulty))
          .slice(0, limit);
      const [it] = await proposeContents({ userId: "u1", date: "2026-10-13", store, now: () => NOW });
      expect(it.options.map((o) => o.id)).toContain(suitable.id);
    }
  });

  it("offers sport on its turn to a C1 learner, and does not recommend the same article for days", async () => {
    const goal = { ...preferences.goals[0], language: "ru" as const, level: "C1" as const, topics: ["culture", "sport", "sciences"] as Topic[] };
    const quiz = content("ru", 0, { title: "mousquetaires", difficulty: "C1", topics: ["culture"], publishedAt: "2026-12-25T11:45:00Z" });
    const recommended: string[] = [];
    let sportDays = 0;
    // One day in each of six weeks: every domain gets its week twice.
    for (const day of ["2026-12-26", "2027-01-02", "2027-01-09", "2027-01-16", "2027-01-23", "2027-01-30"]) {
      const fresh = (n: number, overrides: Partial<CandidateContent>) =>
        content("ru", n, { publishedAt: `${day}T06:00:00Z`, sourceName: `S${n}`, ...overrides });
      // Many C1 contents, so that a B2 one is out of the best ranked.
      const others = Array.from({ length: 14 }, (_, i) => fresh(i + 10, { difficulty: "C1", topics: ["sciences"], publishedAt: "2026-12-24T06:00:00Z" }));
      const { store } = memoryStore({ prefs: { ...preferences, goals: [goal] }, pools: { ru: [quiz, fresh(1, { difficulty: "B2", topics: ["sport"] }), ...others] } });
      const [ru] = await proposeContents({ userId: "u1", date: day, store, now: () => new Date(`${day}T15:00:00Z`) });
      recommended.push(ru.options[0].id);
      if (topicOfTheWeek(goal.topics, day) === "sport") {
        sportDays++;
        expect(ru.options.map((o) => o.id)).toContain("ru-1");
      }
    }
    expect(sportDays).toBe(2);
    expect(recommended.slice(3).filter((id) => id === "ru-0").length).toBeLessThanOrEqual(1);
  });
});

describe("beginner path", () => {
  const beginner: Preferences = {
    ...preferences,
    goals: [{ ...preferences.goals[0], level: "A1" }, preferences.goals[1]],
  };
  const pools = { it: [content("it", 1)], es: [content("es", 1)] };

  it("leaves a language on the path out of the content mission", async () => {
    const { store, calls } = memoryStore({ prefs: beginner, pools });
    const generator = aiGenerator();
    await generateMission({
      userId: "u1", date: "2026-10-13", now: () => NOW, generator,
      store: { ...store, listUnitProgress: async () => [] },
    });
    expect(generator.requests[0].sessions.map((s) => s.language)).toEqual(["es"]);
    expect(calls.claims).toEqual([10]);
    const proposals = await proposeContents({ userId: "u1", date: "2026-10-13", now: () => NOW, store: { ...store, listUnitProgress: async () => [] } });
    expect(proposals.map((p) => p.language)).toEqual(["es"]);
  });

  it("writes nothing when every language of the day is on the path", async () => {
    const onlyIt: Preferences = { ...beginner, goals: [beginner.goals[0]] };
    const { store, calls } = memoryStore({ prefs: onlyIt, pools });
    const outcome = await generateMission({
      userId: "u1", date: "2026-10-13", now: () => NOW, generator: aiGenerator(),
      store: { ...store, listUnitProgress: async () => [] },
    });
    expect(outcome).toEqual({ status: "rest-day" });
    expect(calls.claims).toEqual([]);
  });

  it("gives every language a content when the path progress cannot be read", async () => {
    const { store } = memoryStore({ prefs: beginner, pools });
    const generator = aiGenerator();
    await generateMission({
      userId: "u1", date: "2026-10-13", now: () => NOW, generator,
      store: { ...store, listUnitProgress: async () => { throw new Error("down"); } },
    });
    expect(generator.requests[0].sessions.map((s) => s.language)).toEqual(["it", "es"]);
  });
});

describe("word stress", () => {
  it("replaces the stress written by the model with the one of the dictionary", async () => {
    const goal: Preferences["goals"][number] = { ...preferences.goals[0], language: "ru" };
    const { store, calls } = memoryStore({
      prefs: { ...preferences, goals: [goal] },
      pools: { ru: [content("ru", 1)] },
    });
    const ai = aiGenerator();
    const generator: ExerciseGenerator = {
      ...ai,
      async generate(request) {
        const result = await ai.generate(request);
        const [session] = result.sessions;
        const [expression] = session.expressions;
        return { ...result, sessions: [{ ...session, expressions: [{ ...expression, text: "мо\u0301гильник" }] }] };
      },
    };
    expect((await run(store, generator)).status).toBe("ready");
    expect(calls.completed[0].sessions[0].expressions[0].text).toBe("моги\u0301льник");
  });
});
