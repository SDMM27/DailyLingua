// @vitest-environment jsdom
import { loadMessages } from "@dailylingua/i18n";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NextIntlClientProvider } from "next-intl";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { PracticeQuestion } from "@/lib/alphabet/letters";

const markLettersSeenAction = vi.fn();
vi.mock("@/app/actions/grammar", () => ({ markLettersSeenAction: (...args: unknown[]) => markLettersSeenAction(...args) }));

const { LetterPractice } = await import("./letter-practice");
const messages = await loadMessages("fr");

const questions: PracticeQuestion[] = [
  { key: "ж", shown: "Ж", options: ["zh", "z", "sh"], answer: 0 },
  { key: "ш", shown: "Ш", options: ["z", "sh", "zh"], answer: 1 },
];
const show = () => render(
  <NextIntlClientProvider locale="fr" messages={messages}>
    <LetterPractice questions={questions} language="ru" />
  </NextIntlClientProvider>,
);

beforeEach(() => {
  vi.clearAllMocks();
  markLettersSeenAction.mockResolvedValue({ ok: true, created: 2 });
});

describe("LetterPractice", () => {
  it("shows a big letter in its language with the choices and a progress bar", () => {
    show();
    expect(screen.getByText("Ж").getAttribute("lang")).toBe("ru");
    expect(screen.getAllByRole("button").map((button) => button.textContent)).toEqual(["zh", "z", "sh"]);
    const bar = screen.getByRole("progressbar");
    expect(bar.getAttribute("aria-valuemax")).toBe("2");
    expect(bar.getAttribute("aria-valuenow")).toBe("0");
  });

  it("announces the result of an answer in a polite region and locks the choices", async () => {
    const user = userEvent.setup();
    show();
    await user.click(screen.getByRole("button", { name: "z" }));
    expect(screen.getByText(/Non, elle se lit « zh »/)).toBeTruthy();
    expect(document.querySelector("[aria-live='polite']")?.textContent).toMatch(/Non, elle se lit/);
    expect((screen.getByRole("button", { name: "sh" }) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByRole("progressbar").getAttribute("aria-valuenow")).toBe("1");
  });

  it("marks only the recognised letters as seen at the end and goes back to the grid", async () => {
    const user = userEvent.setup();
    show();
    await user.click(screen.getByRole("button", { name: "zh" }));
    await user.click(screen.getByRole("button", { name: "Continuer" }));
    await user.click(screen.getByRole("button", { name: "z" }));
    expect(screen.getByRole("button", { name: "Terminer" })).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Terminer" }));

    expect(screen.getByRole("heading", { name: "Entraînement terminé" })).toBeTruthy();
    expect(screen.getByText(/1 bonne réponse sur 2/)).toBeTruthy();
    await waitFor(() => expect(markLettersSeenAction).toHaveBeenCalledExactlyOnceWith({ letters: ["ж"] }));
    expect(screen.getByRole("link", { name: "Revoir l’alphabet" }).getAttribute("href")).toBe("/alphabet");
  });

  it("records nothing when no letter was recognised", async () => {
    const user = userEvent.setup();
    show();
    await user.click(screen.getByRole("button", { name: "z" }));
    await user.click(screen.getByRole("button", { name: "Continuer" }));
    await user.click(screen.getByRole("button", { name: "zh" }));
    await user.click(screen.getByRole("button", { name: "Terminer" }));
    expect(screen.getByRole("heading", { name: "Entraînement terminé" })).toBeTruthy();
    expect(markLettersSeenAction).not.toHaveBeenCalled();
  });

  it("offers a retry when the letters could not be recorded", async () => {
    const user = userEvent.setup();
    markLettersSeenAction.mockResolvedValueOnce({ ok: false });
    show();
    await user.click(screen.getByRole("button", { name: "zh" }));
    await user.click(screen.getByRole("button", { name: "Continuer" }));
    await user.click(screen.getByRole("button", { name: "sh" }));
    await user.click(screen.getByRole("button", { name: "Terminer" }));
    await waitFor(() => expect(screen.getByRole("alert")).toBeTruthy());
    await user.click(screen.getByRole("button", { name: "Réessayer" }));
    await waitFor(() => expect(markLettersSeenAction).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(screen.queryByRole("alert")).toBeNull());
  });
});
