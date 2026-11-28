import { describe, expect, it } from "vitest";
import { readDraftPolicy } from "./content-drafts";

describe("readDraftPolicy", () => {
  it("defaults to hide in production and show elsewhere", () => {
    expect(readDraftPolicy("X", { VERCEL_ENV: "production" })).toBe("hide");
    expect(readDraftPolicy("X", { VERCEL_ENV: "preview" })).toBe("show");
    expect(readDraftPolicy("X", {})).toBe("show");
  });

  it("takes the value of the variable, trimmed", () => {
    expect(readDraftPolicy("X", { X: " show ", VERCEL_ENV: "production" })).toBe("show");
    expect(readDraftPolicy("X", { X: "hide" })).toBe("hide");
  });

  it("refuses any other value", () => {
    expect(() => readDraftPolicy("X", { X: "maybe" })).toThrow(/X invalide/);
  });
});
