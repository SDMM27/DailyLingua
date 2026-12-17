import { describe, expect, it, vi } from "vitest";
import { MOCK_PREFERENCES } from "@/lib/data/mock/preferences";

vi.mock("server-only", () => ({}));

const { createSupabaseRepository } = await import("./supabase-repository");

describe("savePreferences and the production level", () => {
  it("never sends the production level to save_preferences, which keeps the stored one", async () => {
    const rpc = vi.fn(async () => ({ error: null }));
    const repo = createSupabaseRepository({ rpc } as never, "user-1");
    const goals = MOCK_PREFERENCES.goals.map((g) => ({ ...g, productionLevel: "C1" as const }));
    await repo.savePreferences({ ...MOCK_PREFERENCES, goals });

    expect(rpc).toHaveBeenCalledTimes(1);
    const [name, args] = rpc.mock.calls[0] as unknown as [string, { p_goals: Record<string, unknown>[] }];
    expect(name).toBe("save_preferences");
    expect(args.p_goals.length).toBe(goals.length);
    for (const goal of args.p_goals) expect(Object.keys(goal)).not.toContain("production_level");
    expect(JSON.stringify(args)).not.toContain("production");
  });
});

describe("music styles", () => {
  it("writes only the profile's music_styles column", async () => {
    const eq = vi.fn(async () => ({ error: null }));
    const update = vi.fn(() => ({ eq }));
    const from = vi.fn(() => ({ update }));
    const repo = createSupabaseRepository({ from } as never, "user-1");
    await repo.saveMusicStyles(["rock", "pop"]);
    expect(from).toHaveBeenCalledWith("profiles");
    expect(update).toHaveBeenCalledWith({ music_styles: ["rock", "pop"] });
    expect(eq).toHaveBeenCalledWith("id", "user-1");
  });
});

describe("speech", () => {
  it("stores consent as a date and withdraws it as null", async () => {
    const eq = vi.fn(async () => ({ error: null }));
    const update = vi.fn(() => ({ eq }));
    const repo = createSupabaseRepository({ from: vi.fn(() => ({ update })) } as never, "user-1");
    await repo.setSpeechConsent(true);
    await repo.setSpeechConsent(false);
    const [[given], [withdrawn]] = update.mock.calls as unknown as [[{ speech_consent_at: string | null }], [{ speech_consent_at: string | null }]];
    expect(typeof given.speech_consent_at).toBe("string");
    expect(withdrawn.speech_consent_at).toBeNull();
    expect(eq).toHaveBeenCalledWith("id", "user-1");
  });

  it("logs a transcription for the user and counts the day's ones", async () => {
    const insert = vi.fn(async () => ({ error: null }));
    const eqDay = vi.fn(async () => ({ count: 4, error: null }));
    const eqUser = vi.fn(() => ({ eq: eqDay }));
    const select = vi.fn(() => ({ eq: eqUser }));
    const from = vi.fn(() => ({ insert, select }));
    const repo = createSupabaseRepository({ from } as never, "user-1");
    await repo.logTranscription({ sessionId: "s1", usedOn: "2026-12-18", seconds: 42 });
    expect(insert).toHaveBeenCalledWith({ user_id: "user-1", session_id: "s1", used_on: "2026-12-18", seconds: 42 });
    expect(await repo.countTranscriptionsOn("2026-12-18")).toBe(4);
    expect(select).toHaveBeenCalledWith("id", { count: "exact", head: true });
    expect(eqDay).toHaveBeenCalledWith("used_on", "2026-12-18");
  });
});
