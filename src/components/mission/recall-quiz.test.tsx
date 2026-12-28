// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ReviewCard } from "@/components/vocabulary/review-session";
import type { VocabularyItem } from "@/lib/schemas/vocabulary";
import { RecallQuiz } from "./recall-quiz";

const TODAY = "2026-12-16";

function word(id: string, term: string, translation: string): VocabularyItem {
  return {
    id,
    language: "ru",
    term,
    translation,
    status: "learning",
    review: { box: 0, dueOn: TODAY, lastReviewedOn: null, reviewCount: 0 },
    addedOn: TODAY,
  };
}

const WORDS = [word("w1", "дом", "la maison"), word("w2", "кот", "le chat"), word("w3", "лес", "la forêt")];

function setup(props: Partial<Parameters<typeof RecallQuiz>[0]> = {}) {
  const onReviewed = vi.fn(async () => {});
  const onComplete = vi.fn();
  render(
    <RecallQuiz words={WORDS} target={2} today={TODAY} done={false} onReviewed={onReviewed} onComplete={onComplete} {...props} />,
  );
  return { user: userEvent.setup(), onReviewed, onComplete };
}

async function answer(user: ReturnType<typeof userEvent.setup>, text: string) {
  await user.type(screen.getByRole("textbox", { name: "Ta réponse" }), text);
  await user.click(screen.getByRole("button", { name: "Vérifier" }));
  await user.click(screen.getByRole("button", { name: "Continuer" }));
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("RecallQuiz", () => {
  it("asks for the word, typed, with no option to pick", () => {
    setup();
    expect(screen.getByText("la maison")).toBeTruthy();
    expect(screen.getByRole("textbox", { name: "Ta réponse" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Afficher la réponse" })).toBeNull();
    expect(screen.queryByRole("combobox")).toBeNull();
  });

  it("records each typed answer as a review and completes after the target", async () => {
    const { user, onReviewed, onComplete } = setup();
    await answer(user, "дом");
    expect(onReviewed).toHaveBeenCalledWith(WORDS[0], "good", "produce");
    expect(onComplete).not.toHaveBeenCalled();
    await answer(user, "кот");
    expect(onReviewed).toHaveBeenCalledTimes(2);
    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(screen.getByText("Quiz terminé : 2 mots revus")).toBeTruthy();
  });

  it("shows a missed word once more at the end, without a second review", async () => {
    const { user, onReviewed, onComplete } = setup();
    await answer(user, "нет");
    expect(onReviewed).toHaveBeenCalledWith(WORDS[0], "again", "produce");
    await answer(user, "кот");
    expect(onComplete).toHaveBeenCalledTimes(1);
    // The missed word comes back as practice.
    expect(screen.getByText("la maison")).toBeTruthy();
    await answer(user, "дом");
    expect(onReviewed).toHaveBeenCalledTimes(2);
    expect(screen.getByText("Quiz terminé : 2 mots revus")).toBeTruthy();
  });

  it("stops asking by ear once the learner hears nothing", async () => {
    vi.stubGlobal("speechSynthesis", {
      getVoices: () => [{ lang: "ru-RU", localService: true }],
      cancel: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    });
    const words = Array.from({ length: 12 }, (_, i) => word(`m${i}`, "дом", "la maison"));
    const { user, onReviewed } = setup({ words, target: 12 });
    // The mode is drawn per word: go on until a word is asked by ear.
    while (!screen.queryByRole("button", { name: "Je n’entends rien" })) await answer(user, "дом");
    const before = onReviewed.mock.calls.length;
    expect(before).toBeLessThan(11);
    await user.type(screen.getByRole("textbox", { name: "Ta réponse" }), "до");
    await user.click(screen.getByRole("button", { name: "Je n’entends rien" }));
    expect(screen.getByText("la maison")).toBeTruthy();
    expect((screen.getByRole("textbox", { name: "Ta réponse" }) as HTMLInputElement).value).toBe("");
    expect(onReviewed).toHaveBeenCalledTimes(before);
    while (screen.queryByRole("textbox", { name: "Ta réponse" })) {
      expect(screen.queryByRole("button", { name: "Écouter" })).toBeNull();
      await answer(user, "дом");
    }
    expect(onReviewed).toHaveBeenCalledTimes(12);
  });

  it.each([
    { mode: "produce", before: 0 },
    { mode: "translate", before: 0 },
    { mode: "listen", before: 1 },
    { mode: "flip", before: 0 },
  ] as const)("lets the learner hear the word with the answer, without its stress mark ($mode)", async ({ mode, before }) => {
    const speak = vi.fn();
    vi.stubGlobal("speechSynthesis", {
      getVoices: () => [{ lang: "ru-RU", localService: true }],
      cancel: vi.fn(),
      resume: vi.fn(),
      speak,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    });
    vi.stubGlobal(
      "SpeechSynthesisUtterance",
      class {
        constructor(public text: string) {}
      },
    );
    const user = userEvent.setup();
    const item = word("w1", "засчи\u0301тывать", "compter");
    render(<ReviewCard item={item} today={TODAY} fixed={mode} muted={false} onMuted={vi.fn()} onGrade={vi.fn()} />);
    expect(screen.queryAllByRole("button", { name: "Écouter" })).toHaveLength(before);
    if (mode !== "flip") await user.type(screen.getByRole("textbox"), "нет");
    await user.click(screen.getByRole("button", { name: mode === "flip" ? "Afficher la réponse" : "Vérifier" }));
    await user.click(screen.getByRole("button", { name: "Écouter" }));
    expect(speak).toHaveBeenCalledTimes(1);
    expect(speak.mock.calls[0][0].text).toBe("засчитывать");
  });

  it("completes at once when nothing is due", () => {
    const { onComplete } = setup({ words: [] });
    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(screen.getByText("Aucun mot à revoir pour l’instant.")).toBeTruthy();
  });

  it("stays done once done", () => {
    const { onComplete } = setup({ done: true });
    expect(onComplete).not.toHaveBeenCalled();
    expect(screen.getByText("Quiz terminé")).toBeTruthy();
    expect(screen.queryByRole("textbox")).toBeNull();
  });
});
