import { beforeEach, describe, expect, it, vi } from "vitest";
import { setSpeechConsent } from "./speech";

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
const repo = vi.hoisted(() => ({ isDemo: false, setSpeechConsent: vi.fn<(c: boolean) => Promise<void>>() }));
vi.mock("@/lib/data/repository", () => ({ getRepository: async () => repo }));

beforeEach(() => {
  vi.clearAllMocks();
  repo.isDemo = false;
  repo.setSpeechConsent.mockResolvedValue();
});

describe("setSpeechConsent", () => {
  it("gives and withdraws consent", async () => {
    expect((await setSpeechConsent(true)).ok).toBe(true);
    expect((await setSpeechConsent(false)).ok).toBe(true);
    expect(repo.setSpeechConsent.mock.calls).toEqual([[true], [false]]);
  });

  it("accepts nothing but a boolean", async () => {
    expect((await setSpeechConsent("yes")).ok).toBe(false);
    expect(repo.setSpeechConsent).not.toHaveBeenCalled();
  });

  it("saves nothing in the demo", async () => {
    repo.isDemo = true;
    expect((await setSpeechConsent(true)).ok).toBe(false);
  });
});
