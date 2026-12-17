import { describe, expect, it } from "vitest";
import { MIN_SUBSCRIBERS, pickOfficialVideo, trustedChannel } from "./music-resolve";

const CHANNEL = "UCabcdefghijklmnopqrstuv";
const result = (videoId: string, channelTitle: string) => ({ videoId, channelTitle, channelId: CHANNEL, title: "x" });

describe("pickOfficialVideo", () => {
  it("prefers the artist's own channel over a fan upload listed first", () => {
    expect(pickOfficialVideo([result("fan00000000", "Best Hits 2020"), result("official000", "Земфира")], "Земфира")).toEqual({
      videoId: "official000",
      channel: "Земфира",
      channelId: CHANNEL,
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

  it("accepts another spelling of the artist's name", () => {
    expect(pickOfficialVideo([result("latin000000", "Zemfira")], "Земфира", ["Zemfira"])?.videoId).toBe("latin000000");
  });

  it("returns null when no channel belongs to the artist", () => {
    expect(pickOfficialVideo([result("other000000", "Lyrics World"), result("other000001", "Karaoke")], "Mahmood")).toBeNull();
  });
});

describe("trustedChannel", () => {
  it("needs a real audience: a namesake channel with few subscribers is refused", () => {
    expect(trustedChannel({ title: "Земфира", subscriberCount: MIN_SUBSCRIBERS, hiddenSubscriberCount: false })).toBe(true);
    expect(trustedChannel({ title: "Земфира", subscriberCount: 120, hiddenSubscriberCount: false })).toBe(false);
    expect(trustedChannel({ title: "Земфира", subscriberCount: 0, hiddenSubscriberCount: true })).toBe(false);
  });

  it("trusts the Topic channels YouTube generates, whose count is often hidden", () => {
    expect(trustedChannel({ title: "Mahmood - Topic", subscriberCount: 0, hiddenSubscriberCount: true })).toBe(true);
  });
});
