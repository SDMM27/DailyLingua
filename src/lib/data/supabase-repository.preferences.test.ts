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

  it("claims a slot through the atomic RPC and records the length on the user's row", async () => {
    const rpc = vi.fn(async () => ({ data: "t1", error: null }));
    const eqUser = vi.fn(async () => ({ error: null }));
    const eqId = vi.fn(() => ({ eq: eqUser }));
    const update = vi.fn(() => ({ eq: eqId }));
    const repo = createSupabaseRepository({ rpc, from: vi.fn(() => ({ update })) } as never, "user-1");
    expect(await repo.claimTranscription({ sessionId: "s1", usedOn: "2026-12-18", limit: 6 })).toBe("t1");
    expect(rpc).toHaveBeenCalledWith("claim_speech_transcription", { p_session_id: "s1", p_used_on: "2026-12-18", p_limit: 6 });
    await repo.finishTranscription("t1", 41.6);
    expect(update).toHaveBeenCalledWith({ seconds: 42 });
    expect(eqId).toHaveBeenCalledWith("id", "t1");
    expect(eqUser).toHaveBeenCalledWith("user_id", "user-1");
  });
});
