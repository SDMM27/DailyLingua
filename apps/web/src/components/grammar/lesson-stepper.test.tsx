// @vitest-environment jsdom
import { ruCourse } from "@dailylingua/content";
import { loadMessages } from "@dailylingua/i18n";
import type { GrammarPoint } from "@dailylingua/schemas";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NextIntlClientProvider } from "next-intl";
import { beforeEach, describe, expect, it, vi } from "vitest";

const finishSheetAction = vi.fn();
vi.mock("@/app/actions/grammar", () => ({ finishSheetAction: (...args: unknown[]) => finishSheetAction(...args) }));

const { LessonStepper } = await import("./lesson-stepper");
const messages = await loadMessages("fr");

const point: GrammarPoint = {
  id: "ru-a1-test",
  level: "A1",
  title: "Une règle",
  summary: "Un résumé",
  rule: ["Première ligne.", "Deuxième ligne."],
  table: { caption: "Cas", headers: ["Genre", "Fin"], rows: [["masculin", "consonne"], ["féminin", "-а"]] },
  examples: [{ text: "Это стол.", translation: "C’est une table." }, { text: "Это книга.", translation: "C’est un livre." }],
  exercises: [
    { type: "choose", prompt: "Это ___ .", options: ["он", "она", "оно"], answer: 1, explanation: "Книга est féminin." },
    { type: "fill", prompt: "Я ___ (читать).", hint: "читать", answers: ["читаю"], explanation: "Première personne." },
    { type: "transform", instruction: "Mets au pluriel.", source: "стол", answers: ["столы"], explanation: "Pluriel en -ы." },
  ],
  categories: ["verb"],
  reviewedOn: null,
  aiReview: ruCourse.points[0]!.aiReview,
};

const show = (patch: { nextSheet?: { title: string; href: string } | null } = {}) => render(
  <NextIntlClientProvider locale="fr" messages={messages}>
    <LessonStepper point={point} language="ru" nextSheet={patch.nextSheet ?? null} listHref="/grammar?level=A1" aiReviewed />
  </NextIntlClientProvider>,
);

beforeEach(() => {
  vi.clearAllMocks();
  finishSheetAction.mockResolvedValue({ ok: true, created: true });
});

describe("LessonStepper", () => {
  it("opens on the rule with a real table and the examples, without a progress bar", () => {
    show();
    expect(screen.getByRole("heading", { level: 1, name: "Une règle" })).toBeTruthy();
    expect(screen.getByRole("table")).toBeTruthy();
    expect(screen.getAllByRole("columnheader").map((cell) => cell.textContent)).toEqual(["Genre", "Fin"]);
    expect(screen.getByText("Это стол.").getAttribute("lang")).toBe("ru");
    expect(screen.queryByRole("progressbar")).toBeNull();
    expect(screen.getByText(/relue par une IA/)).toBeTruthy();
  });

  it("goes through the exercises, marks right and wrong, and records the sheet at the end", async () => {
    const user = userEvent.setup();
    show({ nextSheet: { title: "Suite", href: "/grammar/ru-a1-next" } });
    await user.click(screen.getByRole("button", { name: "Commencer les exercices" }));

    // Exercise 1: a wrong pick shows the mark, the right answer and the explanation, then Continuer.
    expect(screen.getByRole("progressbar").getAttribute("aria-valuenow")).toBe("0");
    expect(screen.getByRole("progressbar").getAttribute("aria-valuetext")).toBe("Exercice 1 sur 3");
    await user.click(screen.getByRole("button", { name: "он" }));
    expect(screen.getByText("Pas tout à fait")).toBeTruthy();
    expect(screen.getByText(/Réponse attendue : она/)).toBeTruthy();
    expect(screen.getByText("Книга est féminin.")).toBeTruthy();
    expect((screen.getByRole("button", { name: "она" }) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByRole("progressbar").getAttribute("aria-valuenow")).toBe("1");
    await user.click(screen.getByRole("button", { name: "Continuer" }));

    // Exercise 2: a typed right answer.
    await user.type(screen.getByLabelText(/Ta réponse/), "читаю");
    await user.click(screen.getByRole("button", { name: "Valider" }));
    expect(screen.getByText("Bonne réponse")).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Continuer" }));

    // Exercise 3: a transform, right with the Enter key.
    expect(screen.getByText("Mets au pluriel.")).toBeTruthy();
    await user.type(screen.getByLabelText(/Ta réponse/), "столы{Enter}");
    expect(screen.getByText("Bonne réponse")).toBeTruthy();
    expect(finishSheetAction).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "Continuer" }));

    expect(screen.getByRole("heading", { name: "Fiche terminée" })).toBeTruthy();
    expect(screen.getByText("2 bonnes réponses sur 3")).toBeTruthy();
    await waitFor(() => expect(screen.getByText("Elle entre dans tes révisions.")).toBeTruthy());
    expect(finishSheetAction).toHaveBeenCalledExactlyOnceWith({ pointId: "ru-a1-test" });
    expect(screen.getByRole("link", { name: "Fiche suivante : Suite" }).getAttribute("href")).toBe("/grammar/ru-a1-next");
    expect(screen.getByRole("link", { name: "Retour aux fiches" }).getAttribute("href")).toBe("/grammar?level=A1");
    expect(document.body.textContent).not.toMatch(/XP/);
  });

  it("does not validate an empty typed answer", async () => {
    const user = userEvent.setup();
    show();
    await user.click(screen.getByRole("button", { name: "Commencer les exercices" }));
    await user.click(screen.getByRole("button", { name: "она" }));
    await user.click(screen.getByRole("button", { name: "Continuer" }));
    expect((screen.getByRole("button", { name: "Valider" }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("offers a retry when the sheet could not be recorded, and says when it was already a review card", async () => {
    const user = userEvent.setup();
    finishSheetAction.mockResolvedValueOnce({ ok: false }).mockResolvedValueOnce({ ok: true, created: false });
    show();
    await user.click(screen.getByRole("button", { name: "Commencer les exercices" }));
    await user.click(screen.getByRole("button", { name: "она" }));
    await user.click(screen.getByRole("button", { name: "Continuer" }));
    await user.type(screen.getByLabelText(/Ta réponse/), "читаю{Enter}");
    await user.click(screen.getByRole("button", { name: "Continuer" }));
    await user.type(screen.getByLabelText(/Ta réponse/), "столы{Enter}");
    await user.click(screen.getByRole("button", { name: "Continuer" }));

    await waitFor(() => expect(screen.getByRole("alert").textContent).toMatch(/Impossible d’enregistrer/));
    await user.click(screen.getByRole("button", { name: "Réessayer" }));
    await waitFor(() => expect(screen.getByText("Elle est déjà dans tes révisions.")).toBeTruthy());
    expect(finishSheetAction).toHaveBeenCalledTimes(2);
  });

  it("does not record a sheet under 60 % and offers to start again without a server call", async () => {
    const user = userEvent.setup();
    show();
    await user.click(screen.getByRole("button", { name: "Commencer les exercices" }));
    await user.click(screen.getByRole("button", { name: "он" }));
    await user.click(screen.getByRole("button", { name: "Continuer" }));
    await user.type(screen.getByLabelText(/Ta réponse/), "нет{Enter}");
    await user.click(screen.getByRole("button", { name: "Continuer" }));
    await user.type(screen.getByLabelText(/Ta réponse/), "столы{Enter}");
    await user.click(screen.getByRole("button", { name: "Continuer" }));

    expect(screen.getByRole("heading", { name: "Presque !" })).toBeTruthy();
    expect(screen.getByText(/au moins 60 %/)).toBeTruthy();
    expect(finishSheetAction).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "Recommencer" }));
    expect(screen.getByRole("progressbar").getAttribute("aria-valuetext")).toBe("Exercice 1 sur 3");
    expect(finishSheetAction).not.toHaveBeenCalled();
  });
});
