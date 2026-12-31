// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { buildMockCorrectionCards, buildMockProductions } from "@/lib/data/mock/productions";
import { stubModalDialogs } from "@/test/dialog";
import { FIXTURE_POINT } from "@/test/grammar-fixtures";
import { ProductionsView } from "./productions-view";

const actions = vi.hoisted(() => ({
  addCorrectionCard: vi.fn(),
  reviewCorrection: vi.fn(),
  deleteCorrectionCard: vi.fn(),
}));
vi.mock("@/app/actions/correction-cards", () => actions);
vi.mock("@/app/actions/vocabulary", () => ({}));

beforeEach(() => {
  stubModalDialogs();
  window.history.replaceState(null, "", "/productions");
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const TODAY = "2026-10-20";
const FIRST = "texte:mock-session-1";

function setup(props: Partial<Parameters<typeof ProductionsView>[0]> = {}) {
  const user = userEvent.setup();
  if (props.initialScreen) window.history.replaceState(null, "", `/productions?vue=${props.initialScreen}`);
  render(
    <ProductionsView
      entries={buildMockProductions(TODAY)}
      cards={buildMockCorrectionCards(TODAY)}
      languages={["ru", "it"]}
      language="ru"
      today={TODAY}
      persist={false}
      {...props}
    />,
  );
  return user;
}

describe("the list of texts", () => {
  it("says so when nothing was written, with the way to the quest", () => {
    setup({ entries: [], cards: [] });
    expect(screen.getByText(/Aucun texte pour l’instant/)).toBeTruthy();
    expect(screen.getByRole("link", { name: "Aller à ma quête" }).getAttribute("href")).toBe("/?langue=ru");
    expect(screen.queryByText("Revoir mes erreurs")).toBeNull();
  });

  it("shows the texts of one language and links the others", () => {
    setup({ language: "it" });
    expect(screen.getByText("Il lavoro da remoto", { exact: false })).toBeTruthy();
    expect(screen.queryByText(/Как читать Платонова/)).toBeNull();
    const nav = within(screen.getByRole("navigation", { name: "Langue" }));
    expect(nav.getByRole("link", { name: "Russe" }).getAttribute("href")).toBe("/productions?langue=ru");
    expect(nav.getByRole("link", { name: "Italien" }).getAttribute("aria-current")).toBe("true");
  });

  it("keeps the older texts in a fold", async () => {
    const [first] = buildMockProductions(TODAY);
    const user = setup({ entries: Array.from({ length: 5 }, (_, i) => ({ ...first, sessionId: `s${i}` })) });
    await user.click(screen.getByText("Mes textes plus anciens (2)"));
    expect(screen.getAllByRole("button", { name: /Платонов/ })).toHaveLength(5);
  });
});

describe("one text", () => {
  it("shows the corrected text first, then the learner's own and the native one", async () => {
    const user = setup();
    await user.click(screen.getByRole("button", { name: "Ouvrir le dernier" }));
    const link = screen.getByRole("link", { name: /Voir l’original/ });
    expect(link.getAttribute("target")).toBe("_blank");
    expect(link.getAttribute("rel")).toBe("noopener noreferrer");
    expect(screen.getByText("он использует").tagName).toBe("MARK");
    await user.click(screen.getByRole("button", { name: "Mon texte" }));
    expect(screen.getByText(/он используют/)).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Naturel" }));
    expect(screen.getByText(/предложения звучат непривычно/).getAttribute("lang")).toBe("ru");
  });

  it("shows a text without a correction as it was written", () => {
    const [first] = buildMockProductions(TODAY);
    setup({ entries: [{ ...first, feedback: undefined }], initialScreen: FIRST });
    expect(screen.getByText("Ce texte n’a pas été corrigé.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Corrigé" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Comment je m’en sors" })).toBeNull();
  });

  it("falls back to the list when the text of the address is unknown", () => {
    setup({ initialScreen: "texte:nope" });
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Mes textes");
  });

  it("explains the scores and links the grammar points suggested by the errors", async () => {
    const point = { ...FIXTURE_POINT, id: "ru-a1-present-first", title: "Le présent, 1re conjugaison" };
    const user = setup({ initialScreen: FIRST, grammarSuggestions: { ru: [{ point, reasons: [{ category: "verb", count: 4 }] }] } });
    await user.click(screen.getByRole("button", { name: "Comment je m’en sors" }));
    const sheet = within(screen.getByRole("dialog"));
    expect(sheet.getByText("Grammaire : 3 sur 5")).toBeTruthy();
    expect(sheet.getByText(/pas un niveau officiel/)).toBeTruthy();
    expect(sheet.getByRole("link", { name: "Le présent, 1re conjugaison" }).getAttribute("href")).toBe("/grammaire/ru/ru-a1-present-first");
  });

  it("compares two months only when both have a corrected text", async () => {
    let user = setup({ initialScreen: FIRST });
    await user.click(screen.getByRole("button", { name: "Comment je m’en sors" }));
    expect(within(screen.getByRole("region", { name: "Évolution" })).getByText(/ces 30 derniers jours, contre/)).toBeTruthy();
    cleanup();
    user = setup({ initialScreen: FIRST, entries: buildMockProductions(TODAY).slice(0, 1) });
    await user.click(screen.getByRole("button", { name: "Comment je m’en sors" }));
    expect(screen.getByText("Pas encore assez de textes pour comparer deux mois.")).toBeTruthy();
  });
});

describe("the corrections of a text", () => {
  it("shows them one at a time, then goes back to the text", async () => {
    const user = setup({ initialScreen: FIRST });
    await user.click(screen.getByRole("button", { name: "Comprendre les 2 corrections" }));
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Verbes");
    expect(screen.getByText("Correction 1 sur 2")).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Correction suivante" }));
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Choix des mots");
    await user.click(screen.getByRole("button", { name: "Précédente" }));
    expect(screen.getByText("Correction 1 sur 2")).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Correction suivante" }));
    await user.click(screen.getByRole("button", { name: "J’ai compris" }));
    expect(await screen.findByRole("button", { name: "Comprendre les 2 corrections" })).toBeTruthy();
  });

  it("keeps a correction for review, once, and remembers it on the way back", async () => {
    actions.addCorrectionCard.mockResolvedValue({ ok: true, data: undefined });
    const user = setup({ persist: true, initialScreen: "corrections:mock-session-1" });
    // The first one is already kept.
    expect(screen.getByText("Gardée dans tes erreurs à revoir")).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Correction suivante" }));
    await user.click(screen.getByRole("button", { name: "Garder pour réviser" }));
    expect(actions.addCorrectionCard).toHaveBeenCalledWith({ sessionId: "mock-session-1", correctionIndex: 1 });
    await user.click(screen.getByRole("button", { name: "Précédente" }));
    await user.click(screen.getByRole("button", { name: "Correction suivante" }));
    expect(screen.queryByRole("button", { name: "Garder pour réviser" })).toBeNull();
  });

  it("says why a correction could not be kept", async () => {
    actions.addCorrectionCard.mockResolvedValue({ ok: false, error: "Boom" });
    const user = setup({ persist: true, initialScreen: "corrections:mock-session-1" });
    await user.click(screen.getByRole("button", { name: "Correction suivante" }));
    await user.click(screen.getByRole("button", { name: "Garder pour réviser" }));
    expect((await screen.findByRole("alert")).textContent).toBe("Boom");
  });

  it("offers nothing to keep in the demo", async () => {
    const user = setup({ initialScreen: "corrections:mock-session-1" });
    await user.click(screen.getByRole("button", { name: "Correction suivante" }));
    expect(screen.queryByRole("button", { name: "Garder pour réviser" })).toBeNull();
  });
});

describe("the errors kept for review", () => {
  it("runs the due cards: reveal the correction, grade, finish", async () => {
    const user = setup();
    await user.click(screen.getByRole("button", { name: /Revoir mes erreurs.*2 à revoir/ }));
    await user.click(screen.getByRole("button", { name: "Revoir 2 erreurs" }));
    const review = within(screen.getByRole("dialog", { name: "Révision de mes erreurs" }));
    expect(review.getByText(/1 sur 2$/)).toBeTruthy();

    await user.type(review.getByLabelText(/Ta version/), "он использует");
    await user.click(review.getByRole("button", { name: "Voir la correction" }));
    expect(review.getByText("Ta version")).toBeTruthy();
    expect(review.getByRole("button", { name: /À revoir.*demain/ })).toBeTruthy();
    await user.click(review.getByRole("button", { name: /^Bien/ }));

    expect(review.getByText(/2 sur 2$/)).toBeTruthy();
    await user.click(review.getByRole("button", { name: "Voir la correction" }));
    await user.click(review.getByRole("button", { name: /^Facile/ }));
    expect(review.getByText("Terminé : 2 erreurs revues")).toBeTruthy();
    await user.click(review.getByRole("button", { name: "Revenir à mes erreurs" }));
    expect(screen.getByText("Aucune erreur à revoir aujourd’hui.")).toBeTruthy();
  });

  it("saves each grade and rolls back a refused one", async () => {
    actions.reviewCorrection.mockResolvedValue({ ok: false, error: "Cette erreur a déjà été révisée ailleurs." });
    const user = setup({ persist: true, initialScreen: "erreurs" });
    await user.click(screen.getByRole("button", { name: "Revoir 2 erreurs" }));
    await user.click(screen.getByRole("button", { name: "Voir la correction" }));
    await user.click(screen.getByRole("button", { name: /^Bien/ }));
    expect(actions.reviewCorrection).toHaveBeenCalledWith({ id: "c1", grade: "good", expectedReviewCount: 0 });
    expect((await screen.findByRole("alert")).textContent).toContain("déjà été révisée");
    await user.click(screen.getByRole("button", { name: "Quitter la révision" }));
    expect(screen.getByRole("button", { name: "Revoir 2 erreurs" })).toBeTruthy();
  });

  it("removes one from the list", async () => {
    actions.deleteCorrectionCard.mockResolvedValue({ ok: true, data: undefined });
    const user = setup({ persist: true, initialScreen: "erreurs" });
    await user.click(screen.getByText(/^Toutes mes erreurs/));
    const before = screen.getAllByRole("button", { name: /^Retirer/ }).length;
    await user.click(screen.getAllByRole("button", { name: /^Retirer/ })[0]);
    expect(actions.deleteCorrectionCard).toHaveBeenCalledTimes(1);
    expect(screen.queryAllByRole("button", { name: /^Retirer/ })).toHaveLength(before - 1);
  });
});
