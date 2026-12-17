import { describe, expect, it } from "vitest";
import { LANGUAGE_CODES } from "@/lib/domain/languages";
import { MUSIC_CATALOG } from "./music-catalog";

describe("MUSIC_CATALOG", () => {
  it("never lists a video twice", () => {
    const ids = MUSIC_CATALOG.map((t) => t.videoId);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("only uses languages of the registry", () => {
    for (const track of MUSIC_CATALOG) expect(LANGUAGE_CODES).toContain(track.language);
  });
});
