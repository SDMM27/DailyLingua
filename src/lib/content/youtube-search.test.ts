import { describe, expect, it } from "vitest";
import { durationMinutes, usableVideos } from "./youtube-search";

function video(id: string, change: { duration?: string; audio?: string; embeddable?: boolean; blocked?: string[]; allowed?: string[] } = {}) {
  return {
    id,
    snippet: { title: id, channelTitle: "C", description: "", ...(change.audio && { defaultAudioLanguage: change.audio }) },
    contentDetails: {
      duration: change.duration ?? "PT8M",
      ...((change.blocked || change.allowed) && { regionRestriction: { blocked: change.blocked, allowed: change.allowed } }),
    },
    status: { embeddable: change.embeddable ?? true },
  };
}

describe("durationMinutes", () => {
  it.each([["PT1H2M30S", 62.5], ["PT45S", 0.75], ["P0D", 0]])("%s", (duration, minutes) => {
    expect(durationMinutes(duration)).toBe(minutes);
  });
});

describe("usableVideos", () => {
  it("leaves out what cannot be shown, is too short or long, or is in another language", () => {
    const items = [
      video("ok"),
      video("same-language", { audio: "ru-RU", allowed: ["FR", "BE"] }),
      video("other-language", { audio: "en" }),
      video("short", { duration: "PT50S" }),
      video("film", { duration: "PT1H40M" }),
      video("not-embeddable", { embeddable: false }),
      video("blocked", { blocked: ["FR"] }),
      video("elsewhere", { allowed: ["US"] }),
    ];
    expect(usableVideos("ru", { items }).map((v) => v.id)).toEqual(["ok", "same-language"]);
  });
});
