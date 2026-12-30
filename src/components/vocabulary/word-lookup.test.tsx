// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { WordLookupResult } from "@/lib/schemas/vocabulary";
import { TappableText, WordLookupProvider } from "./word-lookup";

const actions = vi.hoisted(() => ({ addWord: vi.fn() }));
vi.mock("@/app/actions/vocabulary", () => actions);

const fetchMock = vi.fn<typeof fetch>();
beforeEach(() => vi.stubGlobal("fetch", fetchMock));
afterEach(() => {
  cleanup();
  vi.resetAllMocks();
  vi.unstubAllGlobals();
});

const SENTENCE = "Он был изгнанником.";
const READY: WordLookupResult = {
  status: "ready",
  saved: false,
  lookup: { term: "изгна́нник", translation: "exilé", example: `${SENTENCE} — Il était un exilé.`, uncertain: false },
};
const answer = (result: WordLookupResult) => fetchMock.mockImplementation(async () => Response.json(result));

function show(enabled = true) {
  render(
    <WordLookupProvider enabled={enabled}>
      <p>
        <TappableText language="ru" text={SENTENCE} />
      </p>
    </WordLookupProvider>,
  );
  return userEvent.setup();
}

describe("TappableText", () => {
  it("is the plain text when the lookup is off", () => {
    show(false);
    expect(screen.getByText(SENTENCE)).toBeTruthy();
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("looks the word up in its sentence and adds its dictionary form", async () => {
    answer(READY);
    actions.addWord.mockResolvedValue({ ok: true, data: {} });
    const user = show();
    await user.click(screen.getByRole("button", { name: "изгнанником" }));
    expect(await screen.findByText("изгна́нник")).toBeTruthy();
    expect(JSON.parse(String(fetchMock.mock.calls[0][1]?.body))).toMatchObject({
      language: "ru",
      word: "изгнанником",
      sentence: SENTENCE,
    });

    await user.click(screen.getByRole("button", { name: "Ajouter à mes mots" }));
    expect(actions.addWord).toHaveBeenCalledWith({
      language: "ru",
      term: "изгна́нник",
      translation: "exilé",
      example: `${SENTENCE} — Il était un exilé.`,
    });
    expect(await screen.findByText("Dans tes mots")).toBeTruthy();
  });

  it("asks only once for the same word, and remembers it was added", async () => {
    answer(READY);
    actions.addWord.mockResolvedValue({ ok: true, data: {} });
    const user = show();
    const word = screen.getByRole("button", { name: "изгнанником" });
    await user.click(word);
    await user.click(await screen.findByRole("button", { name: "Ajouter à mes mots" }));
    await user.click(screen.getByRole("button", { name: "Fermer" }));
    expect(document.activeElement).toBe(word);
    await user.click(word);
    expect(await screen.findByText("Dans tes mots")).toBeTruthy();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("says when the word is already in the vocabulary", async () => {
    answer({ ...READY, saved: true });
    const user = show();
    await user.click(screen.getByRole("button", { name: "изгнанником" }));
    expect(await screen.findByText("Dans tes mots")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Ajouter à mes mots" })).toBeNull();
  });

  it("lets the learner type the translation when none came, then asks again on the next touch", async () => {
    fetchMock.mockRejectedValue(new Error("offline"));
    actions.addWord.mockResolvedValue({ ok: false, error: "Ce mot est déjà dans ta liste." });
    const user = show();
    const word = screen.getByRole("button", { name: "изгнанником" });
    await user.click(word);
    await user.type(await screen.findByLabelText("Traduction"), "exilé");
    await user.click(screen.getByRole("button", { name: "Ajouter à mes mots" }));
    expect(actions.addWord).toHaveBeenCalledWith({ language: "ru", term: "изгнанником", translation: "exilé", example: SENTENCE });
    expect((await screen.findByRole("alert")).textContent).toBe("Ce mot est déjà dans ta liste.");

    answer(READY);
    await user.click(word);
    expect(await screen.findByText("изгна́нник")).toBeTruthy();
  });

  it("keeps the translation the learner typed when the word is touched again", async () => {
    answer({ status: "guest" });
    actions.addWord.mockResolvedValue({ ok: true, data: {} });
    const user = show();
    const word = screen.getByRole("button", { name: "изгнанником" });
    await user.click(word);
    await user.type(await screen.findByLabelText("Traduction"), "banni");
    await user.click(screen.getByRole("button", { name: "Ajouter à mes mots" }));
    await user.click(screen.getByRole("button", { name: "Fermer" }));
    await user.click(word);
    expect(await screen.findByText("Dans tes mots")).toBeTruthy();
    expect(screen.getByText("banni")).toBeTruthy();
  });

  it("is plain text on the server, which may cut the words differently", () => {
    const html = renderToString(
      <WordLookupProvider enabled>
        <TappableText language="zh" text="我喜欢音乐。" />
      </WordLookupProvider>,
    );
    expect(html).toBe("我喜欢音乐。");
  });

  it("is one tab stop, with the arrows going from word to word", async () => {
    answer({ status: "guest" });
    const user = show();
    await user.tab();
    expect(document.activeElement?.textContent).toBe("Он");
    await user.keyboard("{ArrowRight}{ArrowRight}");
    expect(document.activeElement?.textContent).toBe("изгнанником");
    await user.keyboard("{Enter}");
    expect(await screen.findByText(/réservée aux comptes complets/)).toBeTruthy();
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});
