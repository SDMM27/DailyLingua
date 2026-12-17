import { describe, expect, it } from "vitest";
import type { MusicTrack } from "@/lib/schemas/music";
import { PLAYLIST_SIZE, musicOfTheDay } from "./music";

function track(language: MusicTrack["language"], style: MusicTrack["style"], n: number): MusicTrack {
  const videoId = `${language}${style}`.padEnd(9, "x").slice(0, 9) + String(n).padStart(2, "0");
  return { language, style, artist: `Artist ${n}`, title: `Song ${n}`, videoId, channel: `Artist ${n}`, channelId: "UCabcdefghijklmnopqrstuv" };
}
const many = (language: MusicTrack["language"], style: MusicTrack["style"], count: number) =>
  Array.from({ length: count }, (_, i) => track(language, style, i));

const CATALOG: MusicTrack[] = [
  ...many("ru", "rock", 14),
  ...many("ru", "pop", 6),
  ...many("it", "pop", 5),
];

describe("musicOfTheDay", () => {
  it("is deterministic for a language, styles and day", () => {
    const a = musicOfTheDay(CATALOG, "ru", ["rock", "pop"], "2026-12-17");
    const b = musicOfTheDay(CATALOG, "ru", ["rock", "pop"], "2026-12-17");
    expect(a).toEqual(b);
  });

  it("changes from one day to another", () => {
    const days = ["2026-12-17", "2026-12-18", "2026-12-19", "2026-12-20", "2026-12-21"];
    const firsts = new Set(days.map((d) => musicOfTheDay(CATALOG, "ru", ["rock", "pop"], d)!.tracks[0].videoId));
    expect(firsts.size).toBeGreaterThan(1);
  });

  it("keeps the language and one chosen style", () => {
    const day = musicOfTheDay(CATALOG, "ru", ["rock"], "2026-12-17")!;
    expect(day.style).toBe("rock");
    expect(day.tracks.every((t) => t.language === "ru" && t.style === "rock")).toBe(true);
  });

  it("falls back to a style the language has when no chosen style is there", () => {
    const day = musicOfTheDay(CATALOG, "it", ["rock", "rap"], "2026-12-17")!;
    expect(day.style).toBe("pop");
    expect(day.tracks).toHaveLength(5);
  });

  it("treats no chosen style as every style", () => {
    const day = musicOfTheDay(CATALOG, "it", [], "2026-12-17")!;
    expect(day.style).toBe("pop");
  });

  it("returns null for a language without songs", () => {
    expect(musicOfTheDay(CATALOG, "de", ["pop"], "2026-12-17")).toBeNull();
  });

  it("caps the playlist and never repeats a video", () => {
    const day = musicOfTheDay(CATALOG, "ru", ["rock"], "2026-12-17")!;
    expect(day.tracks).toHaveLength(PLAYLIST_SIZE);
    expect(new Set(day.tracks.map((t) => t.videoId)).size).toBe(PLAYLIST_SIZE);
  });
});
