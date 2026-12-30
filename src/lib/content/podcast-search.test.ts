import { afterEach, describe, expect, it, vi } from "vitest";
import { searchPodcasts, usableEpisodes } from "./podcast-search";

function episode(title: string, change: Record<string, unknown> = {}) {
  return {
    trackName: title,
    collectionName: "Emission",
    trackViewUrl: "https://podcasts.apple.com/ru/podcast/1",
    episodeUrl: `https://cdn.example.net/${title}.mp3`,
    trackTimeMillis: 20 * 60_000,
    episodeContentType: "audio",
    ...change,
  };
}

afterEach(() => vi.unstubAllGlobals());

describe("usableEpisodes", () => {
  it("leaves out what cannot be played, is too short or long, explicit or repeated", () => {
    const results = [
      episode("ok"),
      episode("ok", { episodeUrl: "https://cdn.example.net/again.mp3" }),
      episode("insecure", { episodeUrl: "http://cdn.example.net/a.mp3" }),
      episode("no-audio", { episodeUrl: undefined }),
      episode("teaser", { trackTimeMillis: 60_000 }),
      episode("marathon", { trackTimeMillis: 90 * 60_000 }),
      episode("explicit", { contentAdvisoryRating: "Explicit" }),
      episode("video", { episodeContentType: "video" }),
    ];
    expect(usableEpisodes({ results }).map((e) => e.title)).toEqual(["ok"]);
  });
});

describe("searchPodcasts", () => {
  it("searches the country of the language and mixes the searches", async () => {
    const fetched = vi.fn(async (url: string) => {
      const term = new URL(url).searchParams.get("term");
      return Response.json({ results: [episode(`${term}1`), episode(`${term}2`), episode("both")] });
    });
    vi.stubGlobal("fetch", fetched);
    expect((await searchPodcasts("ru", ["a", "b"])).map((e) => e.title)).toEqual(["a1", "b1", "a2", "b2", "both"]);
    expect(new URL(fetched.mock.calls[0][0]).searchParams.get("country")).toBe("RU");
  });
});
