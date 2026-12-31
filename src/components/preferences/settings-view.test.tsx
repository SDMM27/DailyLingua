// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MOCK_PREFERENCES } from "@/lib/data/mock/preferences";
import { LANGUAGE_CODES } from "@/lib/domain/languages";
import type { Preferences } from "@/lib/schemas/preferences";
import { stubModalDialogs } from "@/test/dialog";
import { SettingsView } from "./settings-view";

const { refresh, savePreferences } = vi.hoisted(() => ({ refresh: vi.fn(), savePreferences: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh, replace: vi.fn() }), unstable_isUnrecognizedActionError: () => false }));
vi.mock("@/app/actions/preferences", () => ({ savePreferences }));
vi.mock("@/app/actions/auth", () => ({ signOut: vi.fn(), deleteAccount: vi.fn() }));
vi.mock("@/app/actions/push", () => ({}));
vi.mock("@/app/actions/speech", () => ({}));

// The demo preferences work Italian on three days only; most tests want an even week.
const BASE: Preferences = {
  ...MOCK_PREFERENCES,
  goals: MOCK_PREFERENCES.goals.map((g) => ({ ...g, days: [1, 2, 3, 4, 5, 6, 7] })),
};
const [RU, IT] = BASE.goals;

beforeEach(() => {
  stubModalDialogs();
  savePreferences.mockResolvedValue({ ok: true, data: undefined });
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

function setup(props: Partial<Parameters<typeof SettingsView>[0]> = {}) {
  const user = userEvent.setup();
  render(
    <SettingsView initial={BASE} languages={LANGUAGE_CODES} persist email="a@example.test" isGuest={false} paidSources={[]} reminder={null} {...props} />,
  );
  return user;
}

type User = ReturnType<typeof userEvent.setup>;
const open = (user: User, line: string) => user.click(screen.getByRole("button", { name: new RegExp(`^${line}`) }));
const sheet = () => within(screen.getByRole("dialog"));
const button = (name: string | RegExp) => sheet().getByRole("button", { name }) as HTMLButtonElement;
const save = (user: User) => user.click(button("Enregistrer"));
const savedGoals = () => (savePreferences.mock.calls[0][0] as Preferences).goals;
const pressed = (group: string) =>
  [...sheet().getByRole("group", { name: group }).querySelectorAll("button[aria-pressed=true]")].map((b) => b.textContent);

describe("SettingsView", () => {
  it("says each setting's value on its line", () => {
    setup();
    expect(lineOf("Langues et niveaux").textContent).toContain("Russe B2, Italien B1");
    expect(lineOf("Temps et jours").textContent).toContain("Jusqu’à 30 min par jour");
    expect(lineOf("Compte").textContent).toContain("a@example.test");
    // Not set up on this server.
    expect(screen.queryByRole("button", { name: /^Rappels/ })).toBeNull();
    expect(screen.queryByRole("button", { name: /^Mes abonnements/ })).toBeNull();
  });

  it("saves through the server action, closes and says so", async () => {
    const user = setup();
    await open(user, "Difficulté");
    await user.click(sheet().getByRole("radio", { name: /Défi/ }));
    await save(user);
    expect(savePreferences).toHaveBeenCalledWith(expect.objectContaining({ dailyMinutes: 30, difficulty: "challenge" }));
    expect(await screen.findByText("Préférences enregistrées.")).toBeTruthy();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(refresh).toHaveBeenCalled();
    expect(lineOf("Difficulté").textContent).toContain("Défi");
  });

  it("saves nothing in the demo, and says so", async () => {
    const user = setup({ persist: false });
    await open(user, "Difficulté");
    await save(user);
    expect(screen.getByText(/Mode démonstration/)).toBeTruthy();
    expect(savePreferences).not.toHaveBeenCalled();
  });

  it("keeps the screen open with the server's message when saving fails", async () => {
    savePreferences.mockResolvedValue({ ok: false, error: "Boom" });
    const user = setup();
    await open(user, "Difficulté");
    await save(user);
    expect((await sheet().findByRole("alert")).textContent).toBe("Boom");
  });

  it("says so without a network, and can still be closed", async () => {
    vi.spyOn(console, "error").mockImplementationOnce(() => {});
    savePreferences.mockRejectedValue(new TypeError("Failed to fetch"));
    const user = setup();
    await open(user, "Difficulté");
    await save(user);
    expect((await sheet().findByRole("alert")).textContent).toContain("Vérifie ta connexion");
    await user.click(button("Fermer"));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("warns about unsaved changes from « Ajouter une langue » too", async () => {
    const user = setup();
    await open(user, "Langues et niveaux");
    await user.click(button(/^Russe/));
    await user.selectOptions(sheet().getByLabelText("Niveau actuel"), "C1");
    await user.click(button("Voir mes langues"));
    await user.click(button(/^Ajouter une langue/));
    await user.click(button("Fermer"));
    expect(sheet().getByText("Tu as des changements non enregistrés.")).toBeTruthy();
    await save(user);
    expect(savedGoals()[0].level).toBe("C1");
  });

  it("warns once before losing changes, then drops them", async () => {
    const user = setup();
    await open(user, "Temps et jours");
    await user.click(button("Augmenter"));
    await user.click(button("Fermer"));
    expect(sheet().getByText("Tu as des changements non enregistrés.")).toBeTruthy();
    await user.click(button("Fermer sans enregistrer"));
    expect(screen.queryByRole("dialog")).toBeNull();
    await open(user, "Temps et jours");
    expect(sheet().getByText("20 min")).toBeTruthy();
    // Nothing changed this time: it closes at once.
    await user.click(button("Fermer"));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(savePreferences).not.toHaveBeenCalled();
  });

  it("saves the day streak at once, and rolls it back when refused", async () => {
    savePreferences.mockResolvedValueOnce({ ok: true, data: undefined }).mockResolvedValueOnce({ ok: false, error: "Boom" });
    const user = setup();
    await open(user, "Série et voix");
    const box = sheet().getByLabelText("Afficher ma série de jours") as HTMLInputElement;
    expect(box.checked).toBe(true);
    await user.click(box);
    expect(savePreferences).toHaveBeenCalledWith(expect.objectContaining({ showStreak: false }));
    expect(box.checked).toBe(false);
    await user.click(box);
    expect(await sheet().findByText("Boom")).toBeTruthy();
    expect(box.checked).toBe(false);
  });

  describe("languages", () => {
    it("saves the level and the usage of one language", async () => {
      const user = setup();
      await open(user, "Langues et niveaux");
      await user.click(button(/^Russe/));
      await user.selectOptions(sheet().getByLabelText("Niveau actuel"), "C1");
      await user.selectOptions(sheet().getByLabelText("Usage"), "professional");
      await save(user);
      expect(savedGoals()).toEqual([expect.objectContaining({ language: "ru", level: "C1", purpose: "professional" }), IT]);
    });

    it("adds a language on every day with 15 minutes and the first language's tastes", async () => {
      const user = setup();
      await open(user, "Langues et niveaux");
      await user.click(button(/^Ajouter une langue/));
      expect(sheet().queryByRole("button", { name: "Russe" })).toBeNull();
      await user.click(button("Espagnol"));
      await save(user);
      expect(savedGoals()[2]).toMatchObject({ language: "es", weight: 15, days: [1, 2, 3, 4, 5, 6, 7], topics: RU.topics, contentTypes: RU.contentTypes });
      expect(savePreferences.mock.calls[0][0].dailyMinutes).toBe(45);
    });

    it("only offers the languages that have content sources, and warns about a chosen one that lost them", async () => {
      const user = setup({ languages: ["ru", "es"] });
      await open(user, "Langues et niveaux");
      await user.click(button(/^Italien/));
      expect(sheet().getByText(/Plus aucune source de contenus/)).toBeTruthy();
      await user.click(button("Voir mes langues"));
      await user.click(button(/^Ajouter une langue/));
      expect(button("Espagnol")).toBeTruthy();
      expect(sheet().queryByRole("button", { name: "Coréen" })).toBeNull();
    });

    it("removes a language, but never the last one", async () => {
      const user = setup();
      await open(user, "Langues et niveaux");
      await user.click(button(/^Russe/));
      await user.click(button("Retirer cette langue"));
      await user.click(button(/^Italien/));
      expect(sheet().queryByRole("button", { name: "Retirer cette langue" })).toBeNull();
      await save(user);
      expect(savedGoals()).toEqual([IT]);
    });
  });

  describe("time and days", () => {
    const week = () => within(sheet().getByRole("list", { name: "Semaine", hidden: true })).getAllByRole("listitem", { hidden: true }).map((li) => li.textContent);

    it("changes the minutes by steps of 5, never under 10", async () => {
      const user = setup();
      await open(user, "Temps et jours");
      await user.click(button("Italien"));
      expect(button("Diminuer").disabled).toBe(true);
      await user.click(button("Augmenter"));
      expect(sheet().getByText("15 min")).toBeTruthy();
      expect(sheet().getByText("Voir ma semaine : 35 min par jour")).toBeTruthy();
    });

    it("shares the minutes with the presets, offered with several languages only", async () => {
      let user = setup();
      await open(user, "Temps et jours");
      await user.click(button("Équilibré"));
      expect(week()).toContain("Lun : russe 15 min, italien 15 min");
      await user.click(button("Surtout russe"));
      expect(week()).toContain("Lun : russe 20 min, italien 10 min");
      cleanup();
      user = setup({ initial: { ...BASE, goals: [RU] } });
      await open(user, "Temps et jours");
      expect(sheet().queryByRole("button", { name: "Équilibré" })).toBeNull();
    });

    it("refuses more than 120 minutes on one day, but accepts them on different days", async () => {
      let user = setup({ initial: { ...BASE, goals: [{ ...RU, weight: 60 }, { ...IT, weight: 60 }] } });
      await open(user, "Temps et jours");
      await user.click(button("Augmenter"));
      await save(user);
      expect(sheet().getByText("Au plus 120 minutes par jour au total")).toBeTruthy();
      expect(savePreferences).not.toHaveBeenCalled();
      cleanup();
      user = setup({ initial: { ...BASE, goals: [{ ...RU, weight: 80, days: [1, 2, 3] }, { ...IT, weight: 60, days: [4, 5, 6] }] } });
      await open(user, "Temps et jours");
      await save(user);
      expect(savePreferences).toHaveBeenCalledWith(expect.objectContaining({ dailyMinutes: 80 }));
    });

    it("toggles the days and lists the week, with rest days", async () => {
      const user = setup({ initial: MOCK_PREFERENCES });
      await open(user, "Temps et jours");
      expect(week().slice(0, 2)).toEqual(["Lun : russe 20 min, italien 10 min", "Mar : russe 20 min"]);
      expect(sheet().getByText("Voir ma semaine : au plus 30 min par jour")).toBeTruthy();
      await user.click(button("samedi"));
      expect(week()).toContain("Sam : repos");
      await user.click(button("Italien"));
      await user.click(button("vendredi"));
      await save(user);
      expect(savedGoals().map((g) => g.days)).toEqual([[1, 2, 3, 4, 5, 7], [1, 3]]);
    });

    it("does not let the last day be removed", async () => {
      const user = setup({ initial: { ...BASE, goals: [{ ...RU, days: [3] }] } });
      await open(user, "Temps et jours");
      expect(button("mercredi").disabled).toBe(true);
    });
  });

  describe("topics and formats", () => {
    const different: Preferences = {
      ...BASE,
      goals: [
        { ...RU, topics: ["économie"], contentTypes: ["article"] },
        { ...IT, topics: ["cinéma", "gastronomie"], contentTypes: ["podcast"] },
      ],
    };
    const follow = () => sheet().queryByLabelText("Mêmes sujets et formats que russe") as HTMLInputElement | null;

    it("copies the first language's choices to one that follows it", async () => {
      const user = setup();
      await open(user, "Sujets et formats");
      expect(follow()).toBeNull();
      await user.click(button("sport"));
      await user.click(button("Italien"));
      expect(follow()!.checked).toBe(true);
      expect(sheet().queryByRole("group", { name: "Sujets favoris Italien" })).toBeNull();
      await save(user);
      expect(savedGoals()[0].topics).toContain("sport");
      expect(savedGoals()[1].topics).toEqual(savedGoals()[0].topics);
    });

    it("lets a language have its own", async () => {
      const user = setup();
      await open(user, "Sujets et formats");
      await user.click(button("Italien"));
      await user.click(follow()!);
      await user.click(button("sport"));
      await save(user);
      expect(savedGoals()[1].topics).toContain("sport");
      expect(savedGoals()[0].topics).not.toContain("sport");
    });

    it("shows and keeps different choices", async () => {
      const user = setup({ initial: different });
      await open(user, "Sujets et formats");
      expect(pressed("Sujets favoris Russe")).toEqual(["économie"]);
      await user.click(button("Italien"));
      expect(follow()!.checked).toBe(false);
      expect(pressed("Sujets favoris Italien")).toEqual(["cinéma", "gastronomie"]);
      expect(pressed("Types de contenus Italien")).toEqual(["Podcast"]);
      await save(user);
      expect(savedGoals()).toEqual(different.goals);
    });

    it("asks for at least one topic", async () => {
      const user = setup({ initial: { ...BASE, goals: BASE.goals.map((g) => ({ ...g, topics: ["culture" as const] })) } });
      await open(user, "Sujets et formats");
      await user.click(button("culture"));
      await save(user);
      expect(sheet().getByText("Choisis au moins un sujet")).toBeTruthy();
      expect(savePreferences).not.toHaveBeenCalled();
    });
  });

  it("warns a guest that signing out loses the trial", async () => {
    const user = setup({ email: null, isGuest: true });
    await open(user, "Compte");
    expect(sheet().getByRole("link", { name: "Créer mon compte" }).getAttribute("href")).toBe("/creer-mon-compte");
    expect(sheet().getByText(/tu perds ton essai/)).toBeTruthy();
  });
});

function lineOf(line: string) {
  return screen.getByRole("button", { name: new RegExp(`^${line}`) });
}
