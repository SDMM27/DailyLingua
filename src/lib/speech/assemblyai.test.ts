import { describe, expect, it, vi } from "vitest";
import { SpeechUnavailableError, speechModelFor, transcribe } from "./assemblyai";

const HOST = "https://api.eu.assemblyai.com";
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

function fakeFetch(statuses: { status: string; text?: string; audio_duration?: number; error?: string }[]) {
  const calls: { url: string; init?: RequestInit }[] = [];
  let poll = 0;
  const fetch = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
    const u = String(url);
    calls.push({ url: u, init });
    if (u.endsWith("/v2/upload")) return json({ upload_url: "https://cdn.example/audio" });
    if (u.endsWith("/v2/transcript") && init?.method === "POST") return json({ id: "t1", status: "queued" });
    if (u.endsWith("/v2/transcript/t1") && init?.method === "DELETE") return json({ id: "t1" });
    if (u.endsWith("/v2/transcript/t1")) return json({ id: "t1", ...statuses[Math.min(poll++, statuses.length - 1)] });
    return json({}, 404);
  });
  return { fetch, calls };
}

const audio = new Blob([new Uint8Array([1, 2, 3])], { type: "audio/webm" });

describe("speechModelFor", () => {
  it("uses the newest model where it covers the language, Universal-2 elsewhere", () => {
    expect(speechModelFor("ru")).toBe("assemblyai-stt-3-7");
    expect(speechModelFor("zh")).toBe("assemblyai-stt-3-7");
    expect(speechModelFor("pl")).toBe("universal-2");
    expect(speechModelFor("id")).toBe("universal-2");
  });
});

describe("transcribe", () => {
  it("uploads, transcribes on the EU host, deletes and returns the text and length", async () => {
    const { fetch, calls } = fakeFetch([{ status: "processing" }, { status: "completed", text: "Я хотеть пить.", audio_duration: 41.6 }]);
    const result = await transcribe(audio, "ru", { apiKey: "secret", fetch, pollMs: 0 });
    expect(result).toEqual({ text: "Я хотеть пить.", seconds: 42 });
    expect(calls.every((c) => c.url.startsWith(HOST))).toBe(true);
    const submit = JSON.parse(String(calls[1].init?.body));
    expect(submit).toMatchObject({ audio_url: "https://cdn.example/audio", language_code: "ru", speech_models: ["assemblyai-stt-3-7"], disfluencies: true });
    expect(submit).not.toHaveProperty("prompt");
    expect(calls.at(-1)?.init?.method).toBe("DELETE");
    for (const c of calls) {
      expect((c.init?.headers as Record<string, string>).authorization).toBe("secret");
      expect(c.url).not.toContain("secret");
    }
  });

  it("throws on a provider error and still deletes the transcript", async () => {
    const { fetch, calls } = fakeFetch([{ status: "error", error: "bad audio" }]);
    await expect(transcribe(audio, "ru", { apiKey: "k", fetch, pollMs: 0 })).rejects.toBeInstanceOf(SpeechUnavailableError);
    expect(calls.at(-1)?.init?.method).toBe("DELETE");
  });

  it("gives up after the timeout and still deletes the transcript", async () => {
    const { fetch, calls } = fakeFetch([{ status: "processing" }]);
    await expect(transcribe(audio, "ru", { apiKey: "k", fetch, pollMs: 1, timeoutMs: 5 })).rejects.toBeInstanceOf(SpeechUnavailableError);
    expect(calls.at(-1)?.init?.method).toBe("DELETE");
  });

  it("retries a failed deletion once", async () => {
    const { fetch, calls } = fakeFetch([{ status: "completed", text: "да", audio_duration: 1 }]);
    let deletes = 0;
    const flaky = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
      if (init?.method === "DELETE" && deletes++ === 0) return json({}, 500);
      return fetch(url, init);
    });
    await transcribe(audio, "ru", { apiKey: "k", fetch: flaky, pollMs: 0 });
    expect(deletes).toBe(2);
    expect(calls.at(-1)?.init?.method).toBe("DELETE");
  });

  it("aborts a request that hangs past the deadline, then deletes the transcript", async () => {
    const { fetch, calls } = fakeFetch([{ status: "processing" }]);
    const hanging = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
      if (String(url).endsWith("/v2/transcript/t1") && init?.method === "GET") {
        return new Promise<Response>((_, reject) => init.signal?.addEventListener("abort", () => reject(new Error("aborted"))));
      }
      return fetch(url, init);
    });
    await expect(transcribe(audio, "ru", { apiKey: "k", fetch: hanging, pollMs: 0, timeoutMs: 30 })).rejects.toBeInstanceOf(
      SpeechUnavailableError,
    );
    expect(calls.at(-1)?.init?.method).toBe("DELETE");
  });

  it("throws when the upload is refused, without any transcript to delete", async () => {
    const fetch = vi.fn(async () => json({ error: "nope" }, 401));
    await expect(transcribe(audio, "ru", { apiKey: "k", fetch, pollMs: 0 })).rejects.toBeInstanceOf(SpeechUnavailableError);
    expect(fetch).toHaveBeenCalledTimes(1);
  });
});
