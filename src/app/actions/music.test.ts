import { beforeEach, describe, expect, it, vi } from "vitest";
import type { MusicStyle } from "@/lib/schemas/music";
import { saveMusicStyles } from "./music";

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
const repo = vi.hoisted(() => ({
  isDemo: false,
  saveMusicStyles: vi.fn<(styles: MusicStyle[]) => Promise<void>>(),
}));
vi.mock("@/lib/data/repository", () => ({ getRepository: async () => repo }));

beforeEach(() => {
  vi.clearAllMocks();
  repo.isDemo = false;
  repo.saveMusicStyles.mockResolvedValue();
});

describe("saveMusicStyles", () => {
  it("saves known styles", async () => {
    expect(await saveMusicStyles(["rock", "pop"])).toEqual({ ok: true, data: undefined });
    expect(repo.saveMusicStyles).toHaveBeenCalledWith(["rock", "pop"]);
  });

  it("accepts an empty list (every style)", async () => {
    expect((await saveMusicStyles([])).ok).toBe(true);
  });

  it("refuses an unknown style or a style twice without saving", async () => {
    expect((await saveMusicStyles(["jazz"])).ok).toBe(false);
    expect((await saveMusicStyles(["rock", "rock"])).ok).toBe(false);
    expect(repo.saveMusicStyles).not.toHaveBeenCalled();
  });

  it("saves nothing in the demo", async () => {
    repo.isDemo = true;
    expect((await saveMusicStyles(["rock"])).ok).toBe(false);
    expect(repo.saveMusicStyles).not.toHaveBeenCalled();
  });
});
