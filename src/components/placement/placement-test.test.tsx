// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { buildFlatItems } from "@/lib/placement/testing";
import type { PlacementItem } from "@/lib/schemas/placement";
import { PlacementTest } from "./placement-test";

const { push, refresh, completePlacementTest, declareBeginner, shuffle } = vi.hoisted(() => ({
  push: vi.fn(),
  refresh: vi.fn(),
  completePlacementTest: vi.fn(),
  declareBeginner: vi.fn(),
  shuffle: vi.fn(),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push, refresh }) }));
vi.mock("@/app/actions/placement", () => ({ completePlacementTest, declareBeginner }));
// Deterministic order (the bank order), with the calls recorded.
vi.mock("@/lib/domain/placement", async (orig) => ({
  ...(await orig<typeof import("@/lib/domain/placement")>()),
  shufflePlacementItems: shuffle,
}));

beforeEach(() => {
  shuffle.mockImplementation((list: PlacementItem[]) => [...list]);
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

/** 10 per level: 1-4 grammar, 5-7 vocabulary, 8-10 reading; the options are "a" to "d". */
const items = buildFlatItems("it");
const LETTERS = ["a", "b", "c", "d"];
/** A block of 5 is asked as grammar, vocabulary, reading, grammar, vocabulary: bank positions 1, 5, 8, 2, 6. */
const BLOCK = [1, 5, 8, 2, 6];

const find = (level: string, n: number) => items.find((i) => i.id === `it-${level.toLowerCase()}-${n}`)!;
const rightChoice = (level: string, n: number) => find(level, n).answer;
const wrongChoice = (level: string, n: number) => (find(level, n).answer + 1) % 4;
const choose = (user: ReturnType<typeof userEvent.setup>, choice: number) =>
  user.click(screen.getByRole("button", { name: LETTERS[choice] }));
const dontKnow = (user: ReturnType<typeof userEvent.setup>) =>
  user.click(screen.getByRole("button", { name: "Je ne sais pas" }));

const setup = (props: Partial<Parameters<typeof PlacementTest>[0]> = {}) => {
  const user = userEvent.setup();
  render(<PlacementTest language="it" items={items} startLevel="B1" persist {...props} />);
  return user;
};

describe("PlacementTest", () => {
  it("starts with the intro, no variant choice, and warns about the unknown answer", () => {
    setup();
    expect(screen.queryByRole("radio")).toBeNull();
    expect(screen.getByText(/compte comme fausse/)).toBeTruthy();
    expect(screen.getByRole("link", { name: "Passer le test" }).getAttribute("href")).toBe("/niveau");
    expect(shuffle).not.toHaveBeenCalled();
  });

  it("asks the questions at the starting level first, one at a time, with the progress", async () => {
    const user = setup();
    await user.click(screen.getByRole("button", { name: "Commencer" }));
    expect(shuffle).toHaveBeenCalledTimes(1);
    expect(shuffle).toHaveBeenCalledWith(items);
    expect(screen.getByText("Question 1 sur 30 max")).toBeTruthy();
    expect(screen.getByText(/B1 1$/)).toBeTruthy();
    expect(screen.getByRole("img", { name: "blanc à compléter" })).toBeTruthy();
    expect(screen.getByRole("progressbar").getAttribute("aria-valuenow")).toBe("0");
    expect(screen.getByRole("link", { name: "Arrêter" }).getAttribute("href")).toBe("/niveau");

    await choose(user, rightChoice("B1", 1));
    expect(screen.getByText("Question 2 sur 30 max")).toBeTruthy();
    expect(screen.getByText(/B1 5$/)).toBeTruthy();
    expect(screen.getByRole("progressbar").getAttribute("aria-valuenow")).toBe("1");
  });

  it("goes to the result, lets the learner change the level and saves the answers", async () => {
    completePlacementTest.mockResolvedValue({ ok: true, data: { estimate: "B1", confidence: "high" } });
    const user = setup();
    await user.click(screen.getByRole("button", { name: "Commencer" }));
    // B1 passed 5/5, then B2 failed: three wrong answers and two "Je ne sais pas".
    for (const n of BLOCK) await choose(user, rightChoice("B1", n));
    for (const n of BLOCK.slice(0, 3)) await choose(user, wrongChoice("B2", n));
    await dontKnow(user);
    await dontKnow(user);

    expect(screen.getByText("Niveau estimé")).toBeTruthy();
    expect(screen.getByText("B1", { selector: "p" })).toBeTruthy();
    expect(screen.getByText(/Niveau déclaré actuellement : B1/)).toBeTruthy();
    const select = screen.getByLabelText("Niveau à retenir") as HTMLSelectElement;
    expect(select.value).toBe("B1");

    await user.selectOptions(select, "B2");
    await user.click(screen.getByRole("button", { name: "Enregistrer ce niveau" }));
    expect(completePlacementTest).toHaveBeenCalledWith({
      language: "it",
      startLevel: "B1",
      answers: [
        ...BLOCK.map((n) => ({ itemId: `it-b1-${n}`, choice: rightChoice("B1", n) })),
        ...BLOCK.slice(0, 3).map((n) => ({ itemId: `it-b2-${n}`, choice: wrongChoice("B2", n) })),
        { itemId: "it-b2-2", choice: null },
        { itemId: "it-b2-6", choice: null },
      ],
      chosenLevel: "B2",
    });
    expect(push).not.toHaveBeenCalled();
    expect(refresh).toHaveBeenCalled();
    expect(await screen.findByText("Et maintenant ?")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Voir ma mission du jour" }).getAttribute("href")).toBe("/");
    expect(screen.getByRole("link", { name: "Voir mes niveaux" }).getAttribute("href")).toBe("/niveau");
  });

  it("ends after one block of 5 from A1 when everything is wrong", async () => {
    const user = setup({ startLevel: "A1" });
    await user.click(screen.getByRole("button", { name: "Commencer" }));
    for (let i = 0; i < 5; i += 1) await dontKnow(user);
    expect(screen.getByText("Niveau estimé")).toBeTruthy();
    expect(screen.getByText("A1", { selector: "p" })).toBeTruthy();
  });

  it("shows the server error and stays on the result", async () => {
    completePlacementTest.mockResolvedValue({ ok: false, error: "Boom" });
    const user = setup({ startLevel: "A1" });
    await user.click(screen.getByRole("button", { name: "Commencer" }));
    for (let i = 0; i < 5; i += 1) await dontKnow(user);
    await user.click(screen.getByRole("button", { name: "Enregistrer ce niveau" }));
    expect((await screen.findByRole("alert")).textContent).toBe("Boom");
    expect(screen.getByText("Niveau estimé")).toBeTruthy();
    expect(push).not.toHaveBeenCalled();
  });

  it("starts over from the result and draws the order again for a new test", async () => {
    const user = setup({ startLevel: "A1" });
    await user.click(screen.getByRole("button", { name: "Commencer" }));
    for (let i = 0; i < 5; i += 1) await dontKnow(user);
    await user.click(screen.getByRole("button", { name: "Recommencer" }));
    expect(shuffle).toHaveBeenCalledTimes(1);
    await user.click(screen.getByRole("button", { name: "Commencer" }));
    expect(shuffle).toHaveBeenCalledTimes(2);
    expect(screen.getByText("Question 1 sur 30 max")).toBeTruthy();
  });

  it("does not save in the demo", async () => {
    const user = setup({ startLevel: "A1", persist: false });
    await user.click(screen.getByRole("button", { name: "Commencer" }));
    for (let i = 0; i < 5; i += 1) await dontKnow(user);
    expect(screen.getByText("Mode démonstration : rien n’est enregistré.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Enregistrer ce niveau" })).toBeNull();
  });
});

describe("PlacementTest full assessment", () => {
  beforeEach(() => {
    completePlacementTest.mockResolvedValue({ ok: true, data: { estimate: "A1", confidence: "high" } });
  });

  /** A test ended at once (everything wrong from A1), with A2 kept: the assessment is not for a pure beginner. */
  async function finish(props: Partial<Parameters<typeof PlacementTest>[0]> = {}, keep = "A2") {
    const user = setup({ startLevel: "A1", ...props });
    await user.click(screen.getByRole("button", { name: "Commencer" }));
    for (let i = 0; i < 5; i += 1) await dontKnow(user);
    await user.selectOptions(screen.getByLabelText("Niveau à retenir"), keep);
    return user;
  }

  it("does not propose the full assessment to a learner who keeps A1", async () => {
    await finish({ assessmentAvailable: true }, "A1");
    expect(screen.queryByRole("button", { name: "Faire mon bilan complet" })).toBeNull();
    expect(screen.getByRole("button", { name: "Enregistrer ce niveau" })).toBeTruthy();
  });

  it("proposes the full assessment as the main button, and `Plus tard` as the other", async () => {
    await finish({ assessmentAvailable: true });
    expect(screen.getByRole("button", { name: "Faire mon bilan complet" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Plus tard" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Enregistrer ce niveau" })).toBeNull();
  });

  it("saves the level, then opens the assessment of the language", async () => {
    const user = await finish({ assessmentAvailable: true });
    await user.click(screen.getByRole("button", { name: "Faire mon bilan complet" }));
    expect(completePlacementTest).toHaveBeenCalledTimes(1);
    expect(push).toHaveBeenCalledWith("/niveau/it/bilan");
  });

  it("saves the level and shows what comes next on `Plus tard`", async () => {
    const user = await finish({ assessmentAvailable: true });
    await user.click(screen.getByRole("button", { name: "Plus tard" }));
    expect(completePlacementTest).toHaveBeenCalledTimes(1);
    expect(push).not.toHaveBeenCalled();
    expect(await screen.findByText("Et maintenant ?")).toBeTruthy();
  });

  it("proposes nothing when the assessment is not available, which is the default", async () => {
    await finish();
    expect(screen.queryByRole("button", { name: "Faire mon bilan complet" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Plus tard" })).toBeNull();
    expect(screen.getByRole("button", { name: "Enregistrer ce niveau" })).toBeTruthy();
    cleanup();
    await finish({ assessmentAvailable: false });
    expect(screen.queryByRole("button", { name: "Faire mon bilan complet" })).toBeNull();
  });

  it("proposes nothing in the demo even if told the assessment exists", async () => {
    await finish({ assessmentAvailable: true, persist: false });
    expect(screen.queryByRole("button", { name: "Faire mon bilan complet" })).toBeNull();
    expect(screen.getByText("Mode démonstration : rien n’est enregistré.")).toBeTruthy();
  });

  it("shows the server error and stays on the result", async () => {
    completePlacementTest.mockResolvedValue({ ok: false, error: "Boom" });
    const user = await finish({ assessmentAvailable: true });
    await user.click(screen.getByRole("button", { name: "Faire mon bilan complet" }));
    expect((await screen.findByRole("alert")).textContent).toBe("Boom");
    expect(push).not.toHaveBeenCalled();
  });
});

describe("PlacementTest alphabet note", () => {
  it("points to the alphabet and its reading check when the script is not mastered", () => {
    setup({ language: "ru", alphabet: { script: "cyrillic" } });
    expect(screen.getByText(/Tu ne lis pas encore le cyrillique/)).toBeTruthy();
    expect(screen.getByRole("link", { name: "Commence par l’alphabet." }).getAttribute("href")).toBe("/alphabet?langue=ru");
    expect(screen.getByRole("link", { name: "Vérifie-le en 10 mots." }).getAttribute("href")).toBe("/alphabet/ru/test");
  });

  it("says nothing about the alphabet otherwise", () => {
    setup();
    expect(screen.queryByText(/Tu ne lis pas encore/)).toBeNull();
  });
});

describe("PlacementTest next step", () => {
  beforeEach(() => {
    completePlacementTest.mockResolvedValue({ ok: true, data: { estimate: "A1", confidence: "high" } });
  });

  /** Ends at A1 (everything wrong), then saves it. */
  async function saveA1(props: Partial<Parameters<typeof PlacementTest>[0]> = {}) {
    const user = setup({ startLevel: "A1", ...props });
    await user.click(screen.getByRole("button", { name: "Commencer" }));
    for (let i = 0; i < 5; i += 1) await dontKnow(user);
    await user.click(screen.getByRole("button", { name: "Enregistrer ce niveau" }));
    await screen.findByText("Et maintenant ?");
    return user;
  }

  it("sends a beginner who cannot read the script to the alphabet first", async () => {
    await saveA1({ alphabet: { script: "cyrillic" }, beginnerUnit: { id: "it-01", number: 1, title: "Saluer", started: false } });
    const link = screen.getByRole("link", { name: /Apprendre à lire/ });
    expect(link.getAttribute("href")).toBe("/alphabet?langue=it");
    expect(screen.getByText(/le parcours débutant prend le relais/)).toBeTruthy();
  });

  it("sends a beginner who reads the script to the unit the path resumes at", async () => {
    await saveA1({ beginnerUnit: { id: "it-01", number: 1, title: "Saluer", started: false } });
    expect(screen.getByRole("link", { name: /Commencer l’unité 1/ }).getAttribute("href")).toBe("/parcours/it/it-01");
  });

  it("puts the next language to test first, the level's step second", async () => {
    await saveA1({ beginnerUnit: { id: "it-01", number: 1, title: "Saluer", started: true }, nextLanguage: "ru" });
    expect(screen.getByRole("link", { name: /Tester mon russe/ }).getAttribute("href")).toBe("/niveau/ru");
    expect(screen.getByRole("link", { name: "Plus tard : continuer l’unité 1" }).getAttribute("href")).toBe("/parcours/it/it-01");
  });
});

describe("PlacementTest after saving", () => {
  it("keeps showing the next step when the refreshed page passes the saved level as the start level", async () => {
    completePlacementTest.mockResolvedValue({ ok: true, data: { estimate: "A1", confidence: "high" } });
    const user = userEvent.setup();
    const { rerender } = render(<PlacementTest language="it" items={items} startLevel="A2" persist />);
    await user.click(screen.getByRole("button", { name: "Commencer" }));
    for (let i = 0; i < 10 && screen.queryByRole("button", { name: "Je ne sais pas" }); i += 1) await dontKnow(user);
    await user.selectOptions(screen.getByLabelText("Niveau à retenir"), "A1");
    await user.click(screen.getByRole("button", { name: "Enregistrer ce niveau" }));
    await screen.findByText("Et maintenant ?");
    // router.refresh(): the server page now declares A1, the level just saved.
    rerender(<PlacementTest language="it" items={items} startLevel="A1" persist />);
    expect(screen.getByText("Et maintenant ?")).toBeTruthy();
  });
});

describe("PlacementTest beginner shortcut", () => {
  it("declares a beginner without a test, then shows what comes next at A1", async () => {
    declareBeginner.mockResolvedValue({ ok: true });
    const user = setup({ beginnerUnit: { id: "it-unit-1", number: 1, title: "Se présenter", started: false } });
    expect(screen.getByText(/Inutile de passer le test : on commence au niveau A1/)).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Je n’ai jamais appris l’italien" }));
    expect(declareBeginner).toHaveBeenCalledWith({ language: "it" });
    expect(completePlacementTest).not.toHaveBeenCalled();
    expect(screen.getByText("Et maintenant ?")).toBeTruthy();
    expect(screen.getByText("A1")).toBeTruthy();
    expect(screen.getByRole("link", { name: /Commencer l’unité 1/ }).getAttribute("href")).toBe("/parcours/it/it-unit-1");
    expect(refresh).toHaveBeenCalled();
  });

  it("shows the server error and stays on the intro", async () => {
    declareBeginner.mockResolvedValue({ ok: false, error: "Oups" });
    const user = setup();
    await user.click(screen.getByRole("button", { name: /Je n’ai jamais appris/ }));
    expect(screen.getByRole("alert").textContent).toBe("Oups");
    expect(screen.getByRole("button", { name: "Commencer" })).toBeTruthy();
  });

  it("is not offered in the demo", () => {
    setup({ persist: false });
    expect(screen.queryByRole("button", { name: /Je n’ai jamais appris/ })).toBeNull();
  });
});
