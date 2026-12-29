import { describe, expect, it, vi } from "vitest";
import { synthesizeWord, readAzureSpeech } from "@/lib/speech/azure";
import { handleWordAudioRequest } from "./handler";

vi.mock("server-only", () => ({}));

const config = { key: "k", region: "francecentral" };

async function call(body: unknown, overrides: { isDemo?: boolean; config?: typeof config | null; error?: boolean } = {}) {
  const synthesize = vi.fn(async () => {
    if (overrides.error) throw new Error("Azure Speech: 429");
    return new Uint8Array([1, 2, 3]).buffer;
  });
  const request = new Request("http://localhost/api/word-audio", { method: "POST", body: JSON.stringify(body) });
  const response = await handleWordAudioRequest(request, {
    getRepository: async () => ({ isDemo: overrides.isDemo ?? false }),
    config: overrides.config === undefined ? config : overrides.config,
    synthesize,
  });
  return { response, synthesize };
}

describe("handleWordAudioRequest", () => {
  it("returns the MP3 of a word", async () => {
    const { response, synthesize } = await call({ language: "ru", text: " дом " });
    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toBe("audio/mpeg");
    expect((await response.arrayBuffer()).byteLength).toBe(3);
    expect(synthesize).toHaveBeenCalledWith("дом", "ru", config);
  });

  it("reads a whole corrected text", async () => {
    const text = "д".repeat(3500);
    const { response, synthesize } = await call({ language: "ru", text });
    expect(response.status).toBe(200);
    expect(synthesize).toHaveBeenCalledWith(text, "ru", config);
  });

  it.each([
    ["the demo", { language: "ru", text: "дом" }, { isDemo: true }, 403],
    ["a missing key", { language: "ru", text: "дом" }, { config: null }, 503],
    ["an unknown language", { language: "xx", text: "дом" }, {}, 400],
    ["an empty text", { language: "ru", text: " " }, {}, 400],
    ["a text longer than a native version", { language: "ru", text: "д".repeat(3501) }, {}, 400],
  ])("refuses %s without calling Azure", async (_, body, overrides, status) => {
    const { response, synthesize } = await call(body, overrides);
    expect(response.status).toBe(status);
    expect(synthesize).not.toHaveBeenCalled();
  });

  it("answers 503 when Azure fails or its quota is reached", async () => {
    expect((await call({ language: "ru", text: "дом" }, { error: true })).response.status).toBe(503);
  });
});

describe("Azure Speech", () => {
  it("sends the escaped word alone, with the native voice of its language", async () => {
    const doFetch = vi.fn<typeof fetch>(async () => new Response("mp3"));
    await synthesizeWord("a <b> & c", "it", { ...config, fetch: doFetch });
    const [url, init] = doFetch.mock.calls[0];
    expect(url).toBe("https://francecentral.tts.speech.microsoft.com/cognitiveservices/v1");
    expect(init?.body).toContain('<voice name="it-IT-ElsaNeural">a &lt;b&gt; &amp; c</voice>');
  });

  it("throws on a refusal", async () => {
    const doFetch = vi.fn(async () => new Response("", { status: 429 }));
    await expect(synthesizeWord("дом", "ru", { ...config, fetch: doFetch as typeof fetch })).rejects.toThrow("429");
  });

  it("is off without both variables, or with a region that is not one", () => {
    expect(readAzureSpeech({ AZURE_SPEECH_KEY: "k" })).toBeNull();
    expect(readAzureSpeech({ AZURE_SPEECH_KEY: "k", AZURE_SPEECH_REGION: "evil.example/x" })).toBeNull();
    expect(readAzureSpeech({ AZURE_SPEECH_KEY: "k", AZURE_SPEECH_REGION: "francecentral" })).toEqual({ key: "k", region: "francecentral" });
  });
});
