import { describe, expect, it } from "vitest";
import { missionPickHref, readPicks } from "./content-pick";

describe("content picks in the address", () => {
  it("reads none, one or several, without duplicates or oversized values", () => {
    expect(readPicks(undefined)).toEqual([]);
    expect(readPicks("a")).toEqual(["a"]);
    expect(readPicks(["a", "b", "a", "", "x".repeat(65)])).toEqual(["a", "b"]);
  });

  it("puts the newest pick last", () => {
    expect(missionPickHref(["a", "b"], "a")).toBe("/mission?contenu=b&contenu=a");
  });
});
