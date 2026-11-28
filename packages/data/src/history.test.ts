import { describe, expect, it } from "vitest";
import { hasArchivedMissions, listArchivedMissions, parseLegacyCorrection, listProductions, readHistoryWindow, readProduction } from "./history";
import { tableFake } from "./table-fake";

const USER = "00000000-0000-4000-8000-000000000001";
const OTHER = "00000000-0000-4000-8000-000000000002";
const P1 = "00000000-0000-4000-8000-0000000000a1";
const P2 = "00000000-0000-4000-8000-0000000000a2";

const production = (id: string, created_at: string, extra: Record<string, unknown> = {}) =>
  ({ id, user_id: USER, language: "it", mode: "writing", text: "Ho andato a casa.", created_at, ...extra });
const stored = {
  feedback: {
    scores: Object.fromEntries(["grammar", "vocabulary", "register", "coherence"].map((key) => [key, { score: 3, comment: "ok" }])),
    corrections: [{ original: "Ho andato", corrected: "Sono andato", explanation: "andare takes essere", category: "verb" }],
    strength: "Clear.", nativeVersion: "Sono andato a casa.",
  },
  detectedLanguage: "it",
  sentences: [],
};

describe("readHistoryWindow", () => {
  it("reads this user's completed sessions, passed units, reviews and productions of the window", async () => {
    const { client } = tableFake({
      session: [
        { id: "s1", user_id: USER, language: "it", day: "2026-11-27", status: "completed" },
        { id: "s2", user_id: USER, language: "it", day: "2026-11-28", status: "started" },
        { id: "s3", user_id: OTHER, language: "it", day: "2026-11-27", status: "completed" },
        { id: "s4", user_id: USER, language: "it", day: "2026-10-01", status: "completed" },
      ],
      unit_progress: [
        { user_id: USER, unit_id: "it-a1-01", language: "it", passed_at: "2026-11-27T10:00:00Z" },
        { user_id: USER, unit_id: "it-a1-02", language: "it", passed_at: null },
      ],
      review_log: [
        { id: 1, user_id: USER, reviewed_at: "2026-11-27T09:00:00Z" },
        { id: 2, user_id: OTHER, reviewed_at: "2026-11-27T09:00:00Z" },
        { id: 3, user_id: USER, reviewed_at: "2026-09-27T09:00:00Z" },
      ],
      production: [production(P1, "2026-11-27T11:00:00Z"), production(P2, "2026-11-27T11:00:00Z", { user_id: OTHER })],
    });
    const window = await readHistoryWindow(client, USER, {
      firstDay: "2026-11-23", lastDay: "2026-11-29", fromInstant: "2026-11-22T00:00:00Z", toInstant: "2026-11-30T23:59:59Z",
    });
    expect(window.sessions).toEqual([{ id: "s1", language: "it", day: "2026-11-27" }]);
    expect(window.units).toEqual([{ unitId: "it-a1-01", language: "it", passedAt: "2026-11-27T10:00:00Z" }]);
    expect(window.reviews).toEqual(["2026-11-27T09:00:00Z"]);
    expect(window.productions.map(({ id }) => id)).toEqual([P1]);
  });
});

describe("productions", () => {
  it("lists this user's productions, newest first", async () => {
    const { client } = tableFake({ production: [production(P1, "2026-11-20T00:00:00Z"), production(P2, "2026-11-27T00:00:00Z"), production("x", "2026-11-28T00:00:00Z", { user_id: OTHER })] });
    expect((await listProductions(client, USER)).map(({ id }) => id)).toEqual([P2, P1]);
  });

  it("reads one production with its latest correction, and nothing for another user's", async () => {
    const { client } = tableFake({
      production: [production(P1, "2026-11-27T00:00:00Z"), production(P2, "2026-11-27T00:00:00Z")],
      correction: [{ id: "c1", production_id: P1, user_id: USER, explanation_language: "fr", feedback: stored, created_at: "2026-11-27T00:01:00Z" }],
    });
    const detail = await readProduction(client, USER, P1);
    expect(detail?.correction?.stored.feedback.corrections[0]?.corrected).toBe("Sono andato");
    expect((await readProduction(client, USER, P2))?.correction).toBeNull();
    expect(await readProduction(client, OTHER, P1)).toBeNull();
  });

  it("keeps a correction in the old app's shape out of the detail", async () => {
    const { client } = tableFake({
      production: [production(P1, "2026-11-27T00:00:00Z")],
      correction: [{ id: "c1", production_id: P1, user_id: USER, explanation_language: "fr", feedback: { legacy: true }, created_at: "2026-11-27T00:01:00Z" }],
    });
    expect((await readProduction(client, USER, P1))?.correction).toBeNull();
  });
});

describe("legacy corrections", () => {
  const legacy = {
    scores: { grammar: { score: 3, comment: "Correct." }, vocabulary: { score: "x" } },
    corrections: [{ original: "Ho andato", corrected: "Sono andato", explanation: "Andare prend essere." }, 12, {}],
    strength: "Texte clair.",
    nativeVersion: "Sono andato a casa.",
  };

  it("reads the old shape tolerantly", () => {
    expect(parseLegacyCorrection(legacy)).toEqual({
      strength: "Texte clair.",
      nativeVersion: "Sono andato a casa.",
      remarks: [{ original: "Ho andato", corrected: "Sono andato", explanation: "Andare prend essere." }],
      scores: [{ criterion: "grammar", score: 3, comment: "Correct." }],
    });
    expect(parseLegacyCorrection({})).toBeNull();
    expect(parseLegacyCorrection("junk")).toBeNull();
  });

  it("gives the legacy correction of a migrated production", async () => {
    const { client } = tableFake({
      production: [production(P1, "2026-11-27T00:00:00Z")],
      correction: [{ id: "c1", production_id: P1, user_id: USER, explanation_language: "fr", feedback: legacy, created_at: "2026-11-27T00:01:00Z" }],
    });
    const detail = await readProduction(client, USER, P1);
    expect(detail?.correction).toBeNull();
    expect(detail?.legacy?.remarks).toHaveLength(1);
  });
});

describe("archived missions", () => {
  // Rows as PostgREST returns them for the narrow select (the aliases of the payload fields).
  const records = [
    { user_id: USER, legacy_table: "missions", legacy_id: "a", mission_date: "2026-09-01", completed_at: "2026-09-01T10:00:00Z" },
    { user_id: USER, legacy_table: "missions", legacy_id: "b", mission_date: "2026-09-03", completed_at: null },
    { user_id: USER, legacy_table: "feedback", legacy_id: "c" },
    { user_id: OTHER, legacy_table: "missions", legacy_id: "d", mission_date: "2026-09-02" },
    { user_id: USER, legacy_table: "missions", legacy_id: "e", mission_date: null },
  ];

  it("reads the date and completion of the user's missions only, newest first, without the payload", async () => {
    const { client, queries } = tableFake({ legacy_record: records });
    expect(await listArchivedMissions(client, USER)).toEqual([
      { id: "b", day: "2026-09-03", completed: false },
      { id: "a", day: "2026-09-01", completed: true },
      { id: "e", day: null, completed: false },
    ]);
    expect(queries[0]?.chain.join(" ")).not.toMatch(/select\("[^"]*\bpayload\s*,/);
  });

  it("tells whether there is any, with a head count", async () => {
    expect(await hasArchivedMissions(tableFake({ legacy_record: records }).client, USER)).toBe(true);
    expect(await hasArchivedMissions(tableFake({ legacy_record: records.filter((r) => r.user_id !== USER) }).client, USER)).toBe(false);
  });
});
