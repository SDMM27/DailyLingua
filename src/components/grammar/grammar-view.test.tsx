// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { GrammarSuggestion } from "@/lib/domain/grammar-suggestions";
import type { GrammarCard } from "@/lib/schemas/grammar";
import { FIXTURE_POINT } from "@/test/grammar-fixtures";
import { GrammarView } from "./grammar-view";

afterEach(cleanup);

const TODAY = "2026-10-21";
const POINT = { ...FIXTURE_POINT, categories: ["agreement" as const, "verb" as const] };
const OTHER = { ...POINT, id: "it-a1-other", title: "Les articles" };
const suggested = (point: typeof POINT): GrammarSuggestion => ({
  point,
  reasons: [
    { category: "agreement", count: 5 },
    { category: "verb", count: 3 },
  ],
});

function setup(props: Partial<Parameters<typeof GrammarView>[0]> = {}) {
  render(<GrammarView userLanguages={["it"]} language="it" points={[POINT, OTHER]} cards={[]} level="A1" today={TODAY} {...props} />);
}

const useful = () => within(screen.getByRole("region", { name: "Utile maintenant" }));

describe("GrammarView", () => {
  it("puts one suggested point first, with its reasons, and the others in a fold", () => {
    setup({ suggestions: [suggested(POINT), suggested(OTHER)] });
    expect(useful().getByRole("heading").textContent).toBe(POINT.title);
    expect(useful().getAllByText("Accords : 5 erreurs en 30 jours · Verbes : 3 erreurs en 30 jours").length).toBeGreaterThan(0);
    expect(useful().getByRole("link", { name: "Ouvrir la fiche" }).getAttribute("href")).toBe(`/grammaire/it/${POINT.id}`);
    expect(useful().getByText("Utiles aussi (1)")).toBeTruthy();
  });

  it("puts a point due today before the suggestions, once", () => {
    const card = {
      id: "g1",
      language: "it",
      pointId: OTHER.id,
      status: "learning",
      review: { box: 1, dueOn: TODAY, lastReviewedOn: null, reviewCount: 1 },
    } as unknown as GrammarCard;
    setup({ cards: [card], suggestions: [suggested(OTHER)] });
    expect(useful().getByRole("heading").textContent).toBe(OTHER.title);
    expect(useful().getByText("À revoir aujourd’hui")).toBeTruthy();
    expect(useful().queryByText(/Utiles aussi/)).toBeNull();
  });

  it("says so when nothing stands out, and still lists every point", () => {
    setup();
    expect(screen.queryByRole("region", { name: "Utile maintenant" })).toBeNull();
    expect(screen.getByText(/aucune erreur récente/)).toBeTruthy();
    expect(within(screen.getByRole("region", { name: "Toutes les fiches" })).getByText(/2 fiches, ton niveau/)).toBeTruthy();
  });

  it("says when the points stop below the learner's level", () => {
    setup({ level: "B2" });
    expect(screen.getByText(/les fiches s’arrêtent au B1/)).toBeTruthy();
  });

  it("says when the language has no point yet", () => {
    setup({ points: [], hasAlphabet: true });
    expect(screen.getByText(/pas encore de fiche/)).toBeTruthy();
    expect(screen.getByRole("link", { name: "Revoir l’alphabet" }).getAttribute("href")).toBe("/alphabet?langue=it");
  });
});
