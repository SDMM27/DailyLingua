import { describe, expect, it, vi } from "vitest";

import { readingTimeoutMs } from "@/lib/domain/reading-timeout";
import { WRITING_FEEDBACK_LIMITS } from "@/lib/schemas/writing-feedback";
import { maxDuration } from "./route";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/data/repository", () => ({ getRepository: vi.fn() }));

describe("readingTimeoutMs", () => {
  it("leaves more time to a long text, within the life of the route", () => {
    const longest = readingTimeoutMs("a".repeat(WRITING_FEEDBACK_LIMITS.nativeVersion));
    expect(longest).toBeGreaterThan(30_000);
    expect(longest + 2000).toBeLessThan(maxDuration * 1000);
    expect(readingTimeoutMs("дом")).toBeLessThan(10_000);
  });
});
