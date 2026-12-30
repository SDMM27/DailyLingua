// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Language } from "@/lib/schemas/common";
import { OnboardingWizard } from "./onboarding-wizard";

const { replace, savePreferences, skipPlacementTest } = vi.hoisted(() => ({
  replace: vi.fn(),
  savePreferences: vi.fn(),
  skipPlacementTest: vi.fn(),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace }) }));
vi.mock("@/app/actions/preferences", () => ({ savePreferences }));
vi.mock("@/app/actions/placement", () => ({ skipPlacementTest }));

beforeEach(() => {
  savePreferences.mockResolvedValue({ ok: true });
  skipPlacementTest.mockResolvedValue({ ok: true });
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const LANGUAGES: Language[] = ["ru", "it", "en", "es", "de", "pt", "nl", "sv", "pl"];
const STARTS = {
  ru: { script: "cyrillic", unit: { id: "ru-unit-1", number: 1 } },
  it: { unit: { id: "it-unit-1", number: 1 } },
} as const;

const setup = (props: { persist?: boolean } = {}) => {
  const user = userEvent.setup();
  render(<OnboardingWizard languages={LANGUAGES} starts={STARTS} persist={props.persist ?? true} />);
  return user;
};
const click = (user: ReturnType<typeof userEvent.setup>, name: string | RegExp) =>
  user.click(screen.getByRole("button", { name }));

describe("OnboardingWizard", () => {
  it("shows the most chosen languages first, then all of them on demand", async () => {
    const user = setup();
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Quelle langue veux-tu apprendre ?");
    expect(screen.getAllByRole("button", { pressed: false })).toHaveLength(5);
    expect(screen.queryByRole("button", { name: /Portugais/ })).toBeNull();
    expect(screen.getByRole("button", { name: "Continuer" }).hasAttribute("disabled")).toBe(true);
    await click(user, "Voir les 9 langues");
    expect(screen.getByRole("button", { name: /Portugais/ })).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Voir les/ })).toBeNull();
  });

  it("searches by French or native name, ignoring accents", async () => {
    const user = setup();
    await user.type(screen.getByRole("searchbox"), "espanol");
    expect(screen.getByRole("button", { name: /Espagnol/ })).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Italien/ })).toBeNull();
    await user.clear(screen.getByRole("searchbox"));
    await user.type(screen.getByRole("searchbox"), "nederlands");
    expect(screen.getByRole("button", { name: /Néerlandais/ })).toBeTruthy();
    await user.clear(screen.getByRole("searchbox"));
    await user.type(screen.getByRole("searchbox"), "zzz");
    expect(screen.getByText("Aucune langue ne correspond.")).toBeTruthy();
  });

  it("goes back one question at a time", async () => {
    const user = setup();
    expect(screen.queryByRole("button", { name: "← Retour" })).toBeNull();
    await click(user, /Italien/);
    await click(user, "Continuer");
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Où en es-tu en italien ?");
    await click(user, "← Retour");
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Quelle langue veux-tu apprendre ?");
  });

  it("names the language with an elided article on the time question", async () => {
    const user = setup();
    await click(user, /Italien/);
    await click(user, "Continuer");
    await click(user, /Je connais quelques bases/);
    await click(user, "Continuer");
    await click(user, "Continuer"); // tastes: none chosen
    expect(screen.getByText(/Pour l’italien\./)).toBeTruthy();
  });

  it("saves a language at the chosen level, sends it to the test, and records no skip", async () => {
    const user = setup();
    await click(user, /Italien/);
    await click(user, "Continuer");
    await click(user, /Je me débrouille/);
    await click(user, "Continuer");
    await click(user, "Continuer"); // tastes: none chosen
    expect(screen.getByRole("button", { name: /20 minutes/ }).getAttribute("aria-pressed")).toBe("true");
    await click(user, /30 minutes/);
    await click(user, "Terminer");
    expect(savePreferences).toHaveBeenCalledTimes(1);
    const saved = savePreferences.mock.calls[0][0];
    expect(saved).toMatchObject({ dailyMinutes: 30, difficulty: "matched", generationTime: "07:00", showStreak: true });
    expect(saved.goals).toEqual([
      expect.objectContaining({
        language: "it",
        level: "B1",
        targetLevel: "B2",
        focus: "",
        purpose: "general",
        weight: 30,
        days: [1, 2, 3, 4, 5, 6, 7],
      }),
    ]);
    expect(skipPlacementTest).not.toHaveBeenCalled();
    expect(replace).toHaveBeenCalledWith("/niveau/it?bienvenue=1");
  });

  it("asks for the tastes once and applies them to every language", async () => {
    const user = setup();
    await click(user, /Russe/);
    await click(user, "Continuer");
    await click(user, /Je me débrouille/);
    await click(user, "Continuer");
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Qu’est-ce qui te passionne ?");
    await click(user, "Histoire");
    await click(user, "Cinéma");
    await click(user, "Histoire");
    await click(user, "Continuer");
    await click(user, /Ajouter une autre langue/);
    await click(user, /Espagnol/);
    await click(user, "Continuer");
    await click(user, /Je me débrouille/);
    await click(user, "Continuer");
    await click(user, "Terminer");
    expect(savePreferences.mock.calls[0][0].goals.map((g: { topics: string[] }) => g.topics)).toEqual([["cinéma"], ["cinéma"]]);
  });

  it("starts from the level when the language is already chosen", async () => {
    render(<OnboardingWizard languages={LANGUAGES} starts={STARTS} persist initialLanguage="es" />);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Où en es-tu en espagnol ?");
    await click(userEvent.setup(), "← Retour");
    expect(screen.getByRole("button", { name: /Espagnol/ }).getAttribute("aria-pressed")).toBe("true");
  });

  it("maps each answer to a level, one above as the target", async () => {
    const cases: [RegExp, string, string][] = [
      [/Je n’y connais rien/, "A1", "A2"],
      [/quelques bases/, "A2", "B1"],
      [/Je me débrouille/, "B1", "B2"],
      [/Je suis à l’aise/, "B2", "C1"],
    ];
    for (const [answer, level, target] of cases) {
      const user = setup();
      await click(user, /Anglais/);
      await click(user, "Continuer");
      await click(user, answer);
      await click(user, "Continuer");
      await click(user, "Continuer"); // tastes: none chosen
      await click(user, "Terminer");
      expect(savePreferences.mock.lastCall?.[0].goals[0]).toMatchObject({ level, targetLevel: target });
      cleanup();
    }
  });

  it("adds a second language, sums the minutes and goes to the first language needing a test", async () => {
    const user = setup();
    await click(user, /Russe/);
    await click(user, "Continuer");
    await click(user, /Je n’y connais rien/);
    await click(user, "Continuer");
    await click(user, "Continuer"); // tastes: none chosen
    await click(user, /10 minutes/);
    await click(user, /Ajouter une autre langue/);
    expect(screen.queryByRole("button", { name: /Russe/ })).toBeNull();
    await click(user, /Espagnol/);
    await click(user, "Continuer");
    await click(user, /Je suis à l’aise/);
    await click(user, "Continuer");
    expect(screen.getByText("Déjà ajoutées : Russe.")).toBeTruthy();
    await click(user, "Terminer");
    const saved = savePreferences.mock.calls[0][0];
    expect(saved.goals.map((g: { language: string; weight: number }) => [g.language, g.weight])).toEqual([
      ["ru", 10],
      ["es", 20],
    ]);
    expect(saved.dailyMinutes).toBe(30);
    expect(skipPlacementTest).toHaveBeenCalledTimes(1);
    expect(skipPlacementTest).toHaveBeenCalledWith({ language: "ru" });
    expect(replace).toHaveBeenCalledWith("/niveau/es?bienvenue=1");
  });

  it("hides the add button at four languages", async () => {
    const user = setup();
    for (const name of [/Russe/, /Italien/, /Anglais/]) {
      await click(user, name);
      await click(user, "Continuer");
      await click(user, /Je n’y connais rien/);
      await click(user, "Continuer");
      if (name.source === "Russe") await click(user, "Continuer"); // tastes, once
      await click(user, /Ajouter une autre langue/);
    }
    await click(user, /Espagnol/);
    await click(user, "Continuer");
    await click(user, /Je n’y connais rien/);
    await click(user, "Continuer");
    expect(screen.queryByRole("button", { name: /Ajouter une autre langue/ })).toBeNull();
  });

  it("restores the last language when going back from the language question", async () => {
    const user = setup();
    await click(user, /Russe/);
    await click(user, "Continuer");
    await click(user, /Je n’y connais rien/);
    await click(user, "Continuer");
    await click(user, "Continuer"); // tastes: none chosen
    await click(user, /Ajouter une autre langue/);
    await click(user, "← Retour");
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Combien de temps par jour ?");
    expect(screen.queryByText(/Déjà ajoutées/)).toBeNull();
  });

  it("skips the test of a beginner and shows the alphabet as the first step", async () => {
    const user = setup();
    await click(user, /Russe/);
    await click(user, "Continuer");
    await click(user, /Je n’y connais rien/);
    await click(user, "Continuer");
    await click(user, "Continuer"); // tastes: none chosen
    await click(user, "Terminer");
    expect(skipPlacementTest).toHaveBeenCalledWith({ language: "ru" });
    expect(replace).not.toHaveBeenCalled();
    expect(screen.getByText("Et maintenant ?")).toBeTruthy();
    expect(screen.getByRole("link", { name: /Apprendre à lire le cyrillique/ }).getAttribute("href")).toBe("/alphabet?langue=ru");
    expect(screen.getByRole("link", { name: "Aller à l’accueil" }).getAttribute("href")).toBe("/");
  });

  it("points a beginner without alphabet to the first unit", async () => {
    const user = setup();
    await click(user, /Italien/);
    await click(user, "Continuer");
    await click(user, /Je n’y connais rien/);
    await click(user, "Continuer");
    await click(user, "Continuer"); // tastes: none chosen
    await click(user, "Terminer");
    expect(screen.getByRole("link", { name: /Commencer l’unité 1/ }).getAttribute("href")).toBe("/parcours/it/it-unit-1");
  });

  it("falls back to the mission when the language has neither alphabet nor unit", async () => {
    const user = setup();
    await click(user, /Anglais/);
    await click(user, "Continuer");
    await click(user, /Je n’y connais rien/);
    await click(user, "Continuer");
    await click(user, "Continuer"); // tastes: none chosen
    await click(user, "Terminer");
    expect(screen.getByRole("link", { name: /Voir ma mission du jour/ }).getAttribute("href")).toBe("/");
  });

  it("shows the server error and stays on the question", async () => {
    savePreferences.mockResolvedValue({ ok: false, error: "Oups" });
    const user = setup();
    await click(user, /Anglais/);
    await click(user, "Continuer");
    await click(user, /Je me débrouille/);
    await click(user, "Continuer");
    await click(user, "Continuer"); // tastes: none chosen
    await click(user, "Terminer");
    expect(screen.getByRole("alert").textContent).toBe("Oups");
    expect(replace).not.toHaveBeenCalled();
  });

  it("saves nothing in the demo", async () => {
    const user = setup({ persist: false });
    await click(user, /Anglais/);
    await click(user, "Continuer");
    await click(user, /Je me débrouille/);
    await click(user, "Continuer");
    await click(user, "Continuer"); // tastes: none chosen
    await click(user, "Terminer");
    expect(screen.getByText("Mode démonstration : rien n’est enregistré.")).toBeTruthy();
    expect(savePreferences).not.toHaveBeenCalled();
  });
});
