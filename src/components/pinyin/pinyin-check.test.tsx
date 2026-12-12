// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { PinyinExercise } from "@/lib/schemas/pinyin";
import { PinyinCheck } from "./pinyin-check";

const actions = vi.hoisted(() => ({ recordAlphabetCheck: vi.fn() }));
vi.mock("@/app/actions/alphabet", () => actions);

beforeEach(() => {
  vi.stubGlobal(
    "Audio",
    class {
      play() {
        return Promise.resolve();
      }
      pause() {}
    },
  );
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

const DAY = "2026-12-08";

// Ten tone questions, the right answer first (index 0).
const EXERCISES: PinyinExercise[] = Array.from({ length: 10 }, (_, i) => ({
  type: "hear-tone" as const,
  audio: `/pinyin-audio/zh/q${i}.mp3`,
  shown: `q${i}`,
  options: [`ok${i}`, `a${i}`, `b${i}`, `c${i}`],
  answer: 0,
}));

function setup(props: Partial<Parameters<typeof PinyinCheck>[0]> = {}) {
  const user = userEvent.setup();
  render(<PinyinCheck exercises={EXERCISES} day={DAY} language="zh" firstGroupId="zh-alphabet-1" persist {...props} />);
  return user;
}

async function run(user: ReturnType<typeof userEvent.setup>, wrong = 0, skip = 0) {
  await user.click(screen.getByRole("button", { name: "Commencer le test" }));
  for (let i = 0; i < EXERCISES.length; i++) {
    if (i < skip) await user.click(screen.getByRole("button", { name: "Je ne sais pas" }));
    else await user.click(screen.getByRole("button", { name: i < skip + wrong ? `a${i}` : `ok${i}` }));
  }
}

describe("PinyinCheck", () => {
  it("introduces the check, then asks one question at a time with no verdict", async () => {
    const user = setup();
    expect(screen.getByText(/10 questions à l’oreille, il en faut 9 justes/)).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Commencer le test" }));
    expect(screen.getByText("1 / 10")).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "a0" }));
    expect(screen.getByText("2 / 10")).toBeTruthy();
    expect(screen.queryByText(/Juste|Pas tout à fait/)).toBeNull();
  });

  it("sends the answers with the day and marks the course as validated on a pass", async () => {
    actions.recordAlphabetCheck.mockResolvedValue({ ok: true, data: { correct: 10, total: 10, passed: true, marked: 6 } });
    const user = setup();
    await run(user);
    expect(actions.recordAlphabetCheck).toHaveBeenCalledWith({ language: "zh", day: DAY, choices: Array(10).fill(0) });
    expect(await screen.findByText("10 / 10")).toBeTruthy();
    expect(screen.getByText(/Pinyin validé/)).toBeTruthy();
    expect(screen.getByRole("link", { name: "Voir mon pinyin" }).getAttribute("href")).toBe("/pinyin?langue=zh");
  });

  it("sends « Je ne sais pas » as null and leads to the first group on a fail", async () => {
    actions.recordAlphabetCheck.mockResolvedValue({ ok: true, data: { correct: 6, total: 10, passed: false, marked: 0 } });
    const user = setup();
    await run(user, 2, 2);
    expect(actions.recordAlphabetCheck.mock.calls[0][0].choices.slice(0, 4)).toEqual([null, null, 1, 1]);
    expect(await screen.findByText(/Pas encore/)).toBeTruthy();
    expect(screen.getByRole("link", { name: "Commencer par le premier groupe" }).getAttribute("href")).toBe("/pinyin/zh/zh-alphabet-1");
  });

  it("shows the error of the server and saves nothing in the demo", async () => {
    actions.recordAlphabetCheck.mockResolvedValue({ ok: false, error: "Ce test a expiré : recharge la page." });
    const user = setup();
    await run(user);
    expect((await screen.findByRole("alert")).textContent).toContain("Ce test a expiré");
    cleanup();
    actions.recordAlphabetCheck.mockClear();
    const demo = setup({ persist: false });
    await run(demo);
    expect(actions.recordAlphabetCheck).not.toHaveBeenCalled();
    expect(screen.getByText(/Mode démonstration/)).toBeTruthy();
  });
});
