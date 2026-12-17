import { describe, expect, it } from "vitest";
import { pickOfficialVideo } from "./music-resolve";

const result = (videoId: string, channelTitle: string) => ({ videoId, channelTitle, title: "x" });

describe("pickOfficialVideo", () => {
  it("prefers the artist's own channel over a fan upload listed first", () => {
    expect(pickOfficialVideo([result("fan00000000", "Best Hits 2020"), result("official000", "Земфира")], "Земфира")).toEqual({
      videoId: "official000",
      channel: "Земфира",
    });
  });

  it("accepts the auto-generated Topic channel and VEVO", () => {
    expect(pickOfficialVideo([result("topic000000", "Mahmood - Topic")], "Mahmood")?.videoId).toBe("topic000000");
    expect(pickOfficialVideo([result("vevo0000000", "MahmoodVEVO")], "Mahmood")?.videoId).toBe("vevo0000000");
  });

  it("ignores case and accents", () => {
    expect(pickOfficialVideo([result("accent00000", "ZEMFIRA")], "Zemfira")?.videoId).toBe("accent00000");
    expect(pickOfficialVideo([result("accent00001", "Stromae")], "Stromaé")?.videoId).toBe("accent00001");
  });

  it("returns null when no channel belongs to the artist", () => {
    expect(pickOfficialVideo([result("other000000", "Lyrics World"), result("other000001", "Karaoke")], "Mahmood")).toBeNull();
  });
});
