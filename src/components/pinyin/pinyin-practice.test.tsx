// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AlphabetCard } from "@/lib/schemas/alphabet";
import type { PinyinExercise } from "@/lib/schemas/pinyin";
import { PinyinPractice } from "./pinyin-practice";

const actions = vi.hoisted(() => ({ recordAlphabetPractice: vi.fn() }));
vi.mock("@/app/actions/alphabet", () => actions);

const played = vi.hoisted(() => ({ paths: [] as string[] }));

beforeEach(() => {
  played.paths = [];
  vi.stubGlobal(
    "Audio",
    class {
      constructor(public src: string) {}
      play() {
        played.paths.push(this.src);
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

const TODAY = "2026-12-08";

const CARD: AlphabetCard = {
  id: "a1",
  groupId: "zh-alphabet-1",
  language: "zh",
  status: "learning",
  review: { box: 1, dueOn: TODAY, lastReviewedOn: "2026-12-06", reviewCount: 2 },
  addedOn: "2026-12-01",
};

const EXERCISES: PinyinExercise[] = [
  { type: "hear-tone", audio: "/pinyin-audio/zh/ma3.mp3", shown: "ma", options: ["mā", "má", "mǎ", "mà"], answer: 2 },
  { type: "hear-syllable", audio: "/pinyin-audio/zh/zhong1.mp3", options: ["zhōng", "chōng", "zōng", "cōng"], answer: 0 },
  { type: "hear-sandhi", audio: "/pinyin-audio/zh/w-nihao.mp3", hanzi: "你好", written: "＿ hǎo", syllable: "你", options: ["nī", "ní", "nǐ", "nì"], answer: 1 },
  {
    type: "read-pinyin",
    pinyin: "xièxie",
    translation: "merci",
    options: ["/pinyin-audio/zh/w-a.mp3", "/pinyin-audio/zh/w-b.mp3", "/pinyin-audio/zh/w-c.mp3"],
    answer: 1,
  },
];

async function setup(props: Partial<Parameters<typeof PinyinPractice>[0]> = {}) {
  const user = userEvent.setup();
  render(<PinyinPractice groupId="zh-alphabet-1" exercises={EXERCISES} language="zh" today={TODAY} persist {...props} />);
  await user.click(screen.getByRole("button", { name: "S’entraîner" }));
  return user;
}

/** Answers every question; `right` tells which ones get the right answer (by position). */
async function run(user: ReturnType<typeof userEvent.setup>, right: boolean[]) {
  for (const [i, ok] of right.entries()) {
    const exercise = EXERCISES[i];
    if (exercise.type === "read-pinyin") {
      const target = ok ? exercise.answer : (exercise.answer + 1) % 3;
      await user.click(screen.getByRole("radio", { name: new RegExp(`Écouter ${"ABC"[target]}`) }));
      await user.click(screen.getByRole("button", { name: "Valider" }));
    } else {
      const buttons = screen.getByRole("group", { name: "Choisis la bonne réponse" }).querySelectorAll("button");
      await user.click(buttons[ok ? exercise.answer : (exercise.answer + 1) % 4]);
    }
    await user.click(screen.getByRole("button", { name: /Suivant|Voir mon score/ }));
  }
}

describe("PinyinPractice", () => {
  it("starts with one action, then plays the clip of the question and lets it be replayed", async () => {
    const user = await setup();
    expect(screen.getByText("1 / 4")).toBeTruthy();
    expect(played.paths).toEqual(["/pinyin-audio/zh/ma3.mp3"]);
    await user.click(screen.getByRole("button", { name: "Écouter" }));
    expect(played.paths).toEqual(["/pinyin-audio/zh/ma3.mp3", "/pinyin-audio/zh/ma3.mp3"]);
  });

  it("shows the verdict and the right answer at once, with big tap targets", async () => {
    const user = await setup();
    const options = screen.getByRole("group", { name: "Choisis la bonne réponse" }).querySelectorAll("button");
    expect([...options].every((b) => b.className.includes("min-h-14"))).toBe(true);
    await user.click(screen.getByRole("button", { name: "mā" }));
    expect(screen.getByText(/Pas tout à fait/)).toBeTruthy();
    expect(screen.getByText("mǎ", { selector: "span" })).toBeTruthy();
    expect((screen.getByRole("button", { name: "mǎ" }) as HTMLButtonElement).disabled).toBe(true);
    await user.click(screen.getByRole("button", { name: "Suivant" }));
    expect(screen.getByText("2 / 4")).toBeTruthy();
  });

  it("asks which tone is heard on a word, with the hanzi and the blank", async () => {
    const user = await setup();
    await run(user, [true, true]);
    expect(screen.getByText("你好")).toBeTruthy();
    expect(screen.getByText("＿ hǎo")).toBeTruthy();
    expect(screen.getByText("Quel ton entends-tu sur 你 ?")).toBeTruthy();
    expect(played.paths.at(-1)).toBe("/pinyin-audio/zh/w-nihao.mp3");
  });

  it("answers a word to read by listening to the clips then validating", async () => {
    const user = await setup();
    await run(user, [true, true, true]);
    expect(screen.getByText("xièxie")).toBeTruthy();
    expect(screen.getByText("merci")).toBeTruthy();
    // Nothing is shown of the clips: only « Écouter A / B / C », and no validation before a pick.
    expect((screen.getByRole("button", { name: "Valider" }) as HTMLButtonElement).disabled).toBe(true);
    await user.click(screen.getByRole("radio", { name: /Écouter B/ }));
    expect(played.paths.at(-1)).toBe("/pinyin-audio/zh/w-b.mp3");
    await user.click(screen.getByRole("button", { name: "Valider" }));
    expect(screen.getByText(/Juste/)).toBeTruthy();
  });

  it("names the right sound when a heard answer is wrong", async () => {
    const user = await setup();
    await run(user, [true, true, true]);
    await user.click(screen.getByRole("radio", { name: /Écouter A/ }));
    await user.click(screen.getByRole("button", { name: "Valider" }));
    expect(screen.getByText("le son B")).toBeTruthy();
  });

  it("sends the score and reports the card", async () => {
    actions.recordAlphabetPractice.mockResolvedValue({
      ok: true,
      data: { outcome: "created", card: { ...CARD, review: { box: 1, dueOn: "2026-12-10", lastReviewedOn: TODAY, reviewCount: 1 } } },
    });
    const user = await setup();
    await run(user, [true, true, true, false]);
    expect(actions.recordAlphabetPractice).toHaveBeenCalledWith({ groupId: "zh-alphabet-1", correct: 3, total: 4, expectedReviewCount: null });
    expect(await screen.findByText(/Groupe ajouté à tes révisions.*prochaine révision dans 2 j\./)).toBeTruthy();
  });

  it("sends the review count of the card it knows and leads on once passed", async () => {
    actions.recordAlphabetPractice.mockResolvedValue({
      ok: true,
      data: { outcome: "reviewed", card: { ...CARD, review: { ...CARD.review, dueOn: "2026-12-09", reviewCount: 3 } } },
    });
    const user = await setup({ card: CARD, next: { href: "/pinyin/zh/zh-alphabet-2", label: "Groupe suivant : les initiales" } });
    await run(user, [true, true, true, true]);
    expect(actions.recordAlphabetPractice).toHaveBeenCalledWith(expect.objectContaining({ expectedReviewCount: 2 }));
    expect(await screen.findByText("Prochaine révision demain.")).toBeTruthy();
    expect(screen.getByRole("link", { name: /Groupe suivant : les initiales/ }).getAttribute("href")).toBe("/pinyin/zh/zh-alphabet-2");
  });

  it("says when the score is too low, and starts again", async () => {
    actions.recordAlphabetPractice.mockResolvedValue({ ok: true, data: { outcome: "not-passed", card: null } });
    const user = await setup({ next: { href: "/x", label: "Suite" } });
    await run(user, [false, false, true, false]);
    expect(await screen.findByText(/Il faut au moins 60.%/)).toBeTruthy();
    expect(screen.queryByRole("link", { name: /Suite/ })).toBeNull();
    await user.click(screen.getByRole("button", { name: "Recommencer" }));
    expect(screen.getByText("1 / 4")).toBeTruthy();
  });

  it("shows the message of the server when the save is refused", async () => {
    actions.recordAlphabetPractice.mockResolvedValue({ ok: false, error: "Cette fiche a changé entre-temps : recharge la page." });
    const user = await setup();
    await run(user, [true, true, true, true]);
    expect((await screen.findByRole("alert")).textContent).toContain("Cette fiche a changé");
  });

  it("saves nothing in the demo", async () => {
    const user = await setup({ persist: false });
    await run(user, [true, true, true, true]);
    expect(actions.recordAlphabetPractice).not.toHaveBeenCalled();
    expect(screen.getByText(/Mode démonstration.*rien n’est enregistré\./)).toBeTruthy();
  });
});
