import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { isAssessmentUnit } from "@/lib/schemas/unit";
import { getUnit, unitsFor } from "@/lib/units";
import { clipOf, episodeFor, type Beat } from "./index";

const played = unitsFor("it").flatMap((unit) => {
  const episode = episodeFor(unit.id);
  return episode && !isAssessmentUnit(unit) ? [{ unit, episode }] : [];
});

const clipIds = (beat: Beat): string[] => {
  if (beat.kind === "choice") return [beat.hear, beat.reply].filter((id) => typeof id === "string");
  return beat.kind === "pairs" ? beat.clips : [beat.clip];
};

describe("episodes", () => {
  it("has three episodes, all on published units", () => {
    expect(played.map(({ unit }) => unit.id)).toEqual(["it-a1-01-saluer", "it-a1-02-cafe", "it-a1-05-ou-est"]);
    for (const { unit } of played) expect(getUnit(unit.id)?.status).toBe("published");
    expect(episodeFor("it-a1-03-nombres-prix")).toBeNull();
  });

  describe.each(played)("$episode.title", ({ unit, episode }) => {
    it("only plays recorded clips of its unit", () => {
      for (const id of episode.beats.flatMap(clipIds)) {
        const { audio } = clipOf(unit, id);
        expect(audio, id).not.toBeNull();
        expect(existsSync(join("public", audio!)), id).toBe(true);
      }
    });

    it("has one right option per choice, and something to say about each wrong one", () => {
      for (const beat of episode.beats) {
        if (beat.kind !== "choice") continue;
        expect(beat.options.filter((option) => option.bad === undefined), beat.ask).toHaveLength(1);
        expect(new Set(beat.options.map((option) => option.text)).size).toBe(beat.options.length);
      }
    });

    it("rebuilds exactly the sentence heard", () => {
      for (const beat of episode.beats) {
        if (beat.kind === "build") expect(beat.tokens.join(" ")).toBe(clipOf(unit, beat.clip).text);
      }
    });

    it("starts a reply heard after a right choice with that choice", () => {
      for (const beat of episode.beats) {
        if (beat.kind !== "choice" || !beat.reply) continue;
        const right = beat.options.find((option) => option.bad === undefined)!;
        expect(clipOf(unit, beat.reply).text.startsWith(right.text), beat.ask).toBe(true);
      }
    });
  });
});
