import { describe, expect, it } from "vitest";
import { narrowerPassions, samePassions } from "./passions";

describe("narrowerPassions", () => {
  it.each(["Cinéma", " le cinéma ", "L’histoire", "Les jeux vidéo"])("helps to narrow « %s »", (label) => {
    expect(narrowerPassions(label)).toHaveLength(3);
  });
  it.each(["Les films de Miyazaki", "", "constructor"])("leaves « %s » alone", (label) => {
    expect(narrowerPassions(label)).toBeNull();
  });
});

describe("samePassions", () => {
  it("ignores the order but not a change", () => {
    expect(samePassions(["a", "b"], ["b", "a"])).toBe(true);
    expect(samePassions(["a", "b"], ["a"])).toBe(false);
    expect(samePassions(["a", "b"], ["a", "c"])).toBe(false);
  });
});
