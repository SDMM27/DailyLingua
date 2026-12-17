import { beforeEach, describe, expect, it, vi } from "vitest";
import { handleTranscribeRequest, type TranscribeHandlerDeps } from "./handler";

vi.mock("server-only", () => ({}));

const SESSION = "11111111-1111-4111-8111-111111111111";

function makeDeps(overrides: Partial<Record<string, unknown>> = {}) {
  const repo = {
    isDemo: false,
    getToday: vi.fn(async () => "2026-12-18"),
    getPreferences: vi.fn(async () => ({ speechConsent: true })),
    getSpeechSession: vi.fn(async () => ({ language: "ru", mode: "spoken", missionDate: "2026-12-18", level: "B2" })),
    claimTranscription: vi.fn(async (): Promise<string | null> => "t1"),
    finishTranscription: vi.fn(async () => undefined),
    ...overrides,
  };
  const transcribe = vi.fn(async () => ({ text: "Я хотеть пить", seconds: 12 }));
  const deps: TranscribeHandlerDeps = { getRepository: async () => repo as never, transcribe, apiKey: "k" };
  return { repo, transcribe, deps };
}

function request(type = "audio/webm;codecs=opus", size = 1000, sessionId: string = SESSION) {
  const form = new FormData();
  form.set("audio", new File([new Uint8Array(size)], "speech", { type }));
  form.set("sessionId", sessionId);
  return new Request("http://localhost/api/transcribe", { method: "POST", body: form });
}

async function call(deps: TranscribeHandlerDeps, req = request()) {
  const response = await handleTranscribeRequest(req, deps);
  return { status: response.status, body: (await response.json()) as { text?: string; error?: string } };
}

let ctx: ReturnType<typeof makeDeps>;
beforeEach(() => {
  ctx = makeDeps();
});

describe("handleTranscribeRequest", () => {
  it("transcribes, logs the length and returns the text", async () => {
    const { status, body } = await call(ctx.deps);
    expect(status).toBe(200);
    expect(body.text).toBe("Я хотеть пить");
    expect(ctx.transcribe).toHaveBeenCalledWith(expect.any(Blob), "ru");
    expect(ctx.repo.claimTranscription).toHaveBeenCalledWith({ sessionId: SESSION, usedOn: "2026-12-18", limit: 6 });
    expect(ctx.repo.finishTranscription).toHaveBeenCalledWith("t1", 12);
  });

  it("accepts the MP4 recordings of iOS Safari", async () => {
    expect((await call(ctx.deps, request("audio/mp4"))).status).toBe(200);
  });

  it.each([
    ["the demo", { isDemo: true }, 403],
    ["no consent", { getPreferences: vi.fn(async () => ({ speechConsent: false })) }, 403],
    ["someone else's or unknown session", { getSpeechSession: vi.fn(async () => null) }, 404],
    ["a written session", { getSpeechSession: vi.fn(async () => ({ language: "ru", mode: "writing", missionDate: "2026-12-18", level: "B2" })) }, 400],
    ["an old session", { getSpeechSession: vi.fn(async () => ({ language: "ru", mode: "spoken", missionDate: "2026-12-16", level: "B2" })) }, 400],
    ["the daily cap reached", { claimTranscription: vi.fn(async () => null) }, 429],
  ])("refuses %s without calling the provider", async (_, overrides, expected) => {
    const c = makeDeps(overrides);
    expect((await call(c.deps)).status).toBe(expected);
    expect(c.transcribe).not.toHaveBeenCalled();
  });

  it("accepts yesterday's session (a recording just after midnight)", async () => {
    const c = makeDeps({ getSpeechSession: vi.fn(async () => ({ language: "ru", mode: "spoken", missionDate: "2026-12-17", level: "B2" })) });
    expect((await call(c.deps)).status).toBe(200);
  });

  it("refuses another format, an oversized file or a bad session id", async () => {
    expect((await call(ctx.deps, request("video/mp4"))).status).toBe(415);
    expect((await call(ctx.deps, request("audio/mp4", 4_000_001))).status).toBe(413);
    expect((await call(ctx.deps, request("audio/mp4", 10, "x"))).status).toBe(400);
    expect(ctx.transcribe).not.toHaveBeenCalled();
  });

  it("counts a provider failure (the slot stays taken) and answers 503", async () => {
    ctx.transcribe.mockRejectedValueOnce(new Error("down"));
    const { status, body } = await call(ctx.deps);
    expect(status).toBe(503);
    expect(body.error).toBeTruthy();
    expect(ctx.repo.claimTranscription).toHaveBeenCalledOnce();
    expect(ctx.repo.finishTranscription).not.toHaveBeenCalled();
  });

  it("refuses a file larger than the level's longest recording", async () => {
    const c = makeDeps({ getSpeechSession: vi.fn(async () => ({ language: "ru", mode: "spoken", missionDate: "2026-12-18", level: "A1" })) });
    expect((await call(c.deps, request("audio/mp4", 1_100_000))).status).toBe(413);
    expect((await call(c.deps, request("audio/mp4", 900_000))).status).toBe(200);
    expect(c.repo.claimTranscription).toHaveBeenCalledOnce();
  });

  it("still returns the text when logging its length fails", async () => {
    ctx.repo.finishTranscription.mockRejectedValueOnce(new Error("db down"));
    const { status, body } = await call(ctx.deps);
    expect(status).toBe(200);
    expect(body.text).toBe("Я хотеть пить");
  });

  it("answers 503 without a key, before any call", async () => {
    const c = makeDeps();
    expect((await call({ ...c.deps, apiKey: undefined })).status).toBe(503);
    expect(c.transcribe).not.toHaveBeenCalled();
  });
});
