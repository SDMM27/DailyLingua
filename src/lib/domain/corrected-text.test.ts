import { describe, expect, it } from "vitest";
import { correctedParts } from "./corrected-text";

const fix = (original: string, corrected: string) => ({ original, corrected });
const read = (body: string, fixes: { original: string; corrected: string }[]) =>
  correctedParts(body, fixes)
    .map((p) => p.text)
    .join("");

describe("correctedParts", () => {
  it("puts the corrections in place, in the order of the text", () => {
    expect(correctedParts("Io ha due gatto.", [fix("due gatto", "due gatti"), fix("Io ha", "Io ho")])).toEqual([
      { text: "Io ho", correction: 1 },
      { text: " " },
      { text: "due gatti", correction: 0 },
      { text: "." },
    ]);
  });

  it("corrects two occurrences of the same passage when both are listed", () => {
    expect(read("la, la", [fix("la", "il"), fix("la", "lo")])).toBe("il, lo");
  });

  it("leaves out a passage that is not in the text, or that overlaps another", () => {
    expect(read("Vado a casa", [fix("absent", "x"), fix("a casa", "in casa"), fix("Vado a", "Torno a")])).toBe("Vado in casa");
  });

  it("gives the text back without corrections", () => {
    expect(correctedParts("Ciao", [])).toEqual([{ text: "Ciao" }]);
    expect(correctedParts("", [])).toEqual([]);
  });
});
