// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Language } from "@/lib/schemas/common";
import { buildMockVocabulary, buildMockVocabularyLists } from "@/lib/data/mock/vocabulary";
import type { VocabularyItem, VocabularyList } from "@/lib/schemas/vocabulary";
import { stubModalDialogs } from "@/test/dialog";
import { VocabularyView } from "./vocabulary-view";

const actions = vi.hoisted(() => ({
  addWord: vi.fn(),
  reviewWord: vi.fn(),
  setWordStatus: vi.fn(),
  deleteWord: vi.fn(),
  createList: vi.fn(),
  updateList: vi.fn(),
  deleteList: vi.fn(),
  importWords: vi.fn(),
  translateWords: vi.fn(),
}));
vi.mock("@/app/actions/vocabulary", () => actions);

beforeEach(() => {
  stubModalDialogs();
  window.history.replaceState(null, "", "/vocabulaire");
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const TODAY = "2026-10-13";

interface SetupOptions {
  persist?: boolean;
  items?: VocabularyItem[];
  lists?: VocabularyList[];
  canTranslate?: boolean;
  isGuest?: boolean;
  language?: Language;
  /** Screen the page opens on. */
  vue?: string;
}

function setup({
  persist = false,
  items = buildMockVocabulary(TODAY),
  lists = buildMockVocabularyLists(),
  canTranslate = false,
  isGuest = false,
  language = "ru",
  vue,
}: SetupOptions = {}) {
  const user = userEvent.setup();
  if (vue) window.history.replaceState(null, "", `/vocabulaire?vue=${vue}`);
  render(
    <VocabularyView
      initialItems={items}
      initialLists={lists}
      languages={["ru", "it"]}
      language={language}
      initialScreen={vue}
      today={TODAY}
      persist={persist}
      canTranslate={canTranslate}
      isGuest={isGuest}
    />,
  );
  return user;
}

/** The words of « Chercher un mot ». */
const wordList = () => within(screen.getByRole("list", { name: "Mes mots" }));

/** « Mes listes »: a list's actions are inside its card. */
const list = () => within(screen.getByRole("list", { name: "Mes listes" }));

type User = ReturnType<typeof userEvent.setup>;
const startReview = (user: User) => user.click(screen.getByRole("button", { name: /^Réviser \d+ mot/ }));
async function chooseMode(user: User, mode: string) {
  await user.click(screen.getByRole("button", { name: "Mode" }));
  await user.click(screen.getByRole("radio", { name: mode }));
}
/** The default session mixes modes by box; these tests are about the flashcards. */
async function reviewCards(user: User) {
  await startReview(user);
  await chooseMode(user, "Cartes");
}

describe("VocabularyView", () => {
  it("runs a review session through all due words", async () => {
    const user = setup();
    await reviewCards(user);
    expect(screen.getByText("Russe · 1 sur 3")).toBeTruthy();
    for (let i = 0; i < 3; i++) {
      await user.click(screen.getByRole("button", { name: "Afficher la réponse" }));
      await user.click(screen.getByRole("button", { name: /^Bien/ }));
    }
    expect(screen.getByText("Terminé : 3 mots revus")).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Revenir à mes mots" }));
    expect(screen.getByText("Rien à revoir aujourd’hui. Tu es à jour.")).toBeTruthy();
  });

  it("shows the next interval on each grade button", async () => {
    const user = setup();
    await reviewCards(user);
    await user.click(screen.getByRole("button", { name: "Afficher la réponse" }));
    // First due word is in box 2 (interval 4); "again" → tomorrow, "good" → box 3 = 8 days.
    expect(screen.getByRole("button", { name: /À revoir.*demain/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: /Bien.*dans 8 j/ })).toBeTruthy();
  });

  it("validates and adds a new word", async () => {
    const user = setup({ vue: "mots" });
    await user.click(screen.getByRole("button", { name: "Ajouter un mot" }));
    await user.click(screen.getByRole("button", { name: "Ajouter à mes mots" }));
    expect(screen.getAllByRole("alert").map((a) => a.textContent)).toEqual([
      "Le mot est obligatoire",
      "La traduction est obligatoire",
    ]);

    await user.type(screen.getByLabelText("Mot ou expression"), "вдобавок");
    await user.type(screen.getByLabelText("Traduction"), "en plus");
    await user.click(screen.getByRole("button", { name: "Ajouter à mes mots" }));
    expect(wordList().getByText("вдобавок")).toBeTruthy();
    expect(screen.getByRole("status").textContent).toContain("вдобавок");
    expect(screen.queryByLabelText("Mot ou expression")).toBeNull();
  });

  describe("automatic translation of a new word", () => {
    const translateButton = () => screen.queryByRole("button", { name: "Traduire et ajouter un exemple" });

    it("is offered only when it is on and not to guests", async () => {
      let user = setup({ canTranslate: false, vue: "mots" });
      await user.click(screen.getByRole("button", { name: "Ajouter un mot" }));
      expect(translateButton()).toBeNull();
      cleanup();

      user = setup({ canTranslate: true, isGuest: true, vue: "mots" });
      await user.click(screen.getByRole("button", { name: "Ajouter un mot" }));
      expect(translateButton()).toBeNull();
    });

    it("fills the translation and an example on leaving the word, marked to be checked until edited", async () => {
      actions.translateWords.mockResolvedValue({
        ok: true,
        data: {
          status: "ready",
          translations: [{ term: "вдобавок", translation: "en plus", uncertain: true, example: "Вдобавок пошёл дождь. — En plus, il s’est mis à pleuvoir." }],
        },
      });
      const user = setup({ canTranslate: true, vue: "mots" });
      await user.click(screen.getByRole("button", { name: "Ajouter un mot" }));
      expect((translateButton() as HTMLButtonElement).disabled).toBe(true); // no word yet

      await user.type(screen.getByLabelText("Mot ou expression"), " вдобавок ");
      await user.tab();
      expect(actions.translateWords).toHaveBeenCalledTimes(1);
      expect(actions.translateWords).toHaveBeenCalledWith({ language: "ru", terms: ["вдобавок"] });
      expect((await screen.findByLabelText("Traduction") as HTMLInputElement).value).toBe("en plus");
      expect((screen.getByLabelText(/Exemple/) as HTMLTextAreaElement).value).toBe(
        "Вдобавок пошёл дождь. — En plus, il s’est mis à pleuvoir.",
      );
      // Leaving the field again does not ask twice for the same word.
      await user.click(screen.getByLabelText("Mot ou expression"));
      await user.tab();
      expect(actions.translateWords).toHaveBeenCalledTimes(1);
      expect(screen.getByText("à vérifier · incertain")).toBeTruthy();

      await user.type(screen.getByLabelText("Traduction"), ", de plus");
      expect(screen.queryByText(/à vérifier/)).toBeNull();
      await user.click(screen.getByRole("button", { name: "Ajouter à mes mots" }));
      expect(wordList().getByText("en plus, de plus")).toBeTruthy();
    });

    it("explains when the model gives nothing", async () => {
      const user = setup({ canTranslate: true, vue: "mots" });
      await user.click(screen.getByRole("button", { name: "Ajouter un mot" }));
      await user.type(screen.getByLabelText("Mot ou expression"), "вдобавок");

      actions.translateWords.mockResolvedValueOnce({ ok: true, data: { status: "ready", translations: [] } });
      await user.click(translateButton()!);
      expect((await screen.findByRole("status")).textContent).toMatch(/Pas de suggestion/);

      actions.translateWords.mockResolvedValueOnce({ ok: true, data: { status: "limit" } });
      await user.click(translateButton()!);
      expect((await screen.findByRole("status")).textContent).toMatch(/limite de 200 traductions/);
      expect((screen.getByLabelText("Traduction") as HTMLInputElement).value).toBe("");
    });
  });

  it("filters by language, status and list", async () => {
    const user = setup({ vue: "mots" });
    expect(wordList().getByText("впро́чем")).toBeTruthy();
    expect(wordList().queryByText("darsi da fare")).toBeNull();
    await user.click(screen.getByRole("button", { name: "Filtrer" }));
    const sheet = within(screen.getByRole("dialog", { name: "Filtrer" }));

    await user.click(sheet.getByRole("button", { name: "Italien" }));
    expect(wordList().queryByText("впро́чем")).toBeNull();
    expect(wordList().getByText("darsi da fare")).toBeTruthy();

    const inList = within(sheet.getByRole("group", { name: "Liste" }));
    await user.click(inList.getByRole("button", { name: "Expressions du cours" }));
    expect(wordList().getAllByRole("listitem")).toHaveLength(2);
    expect(wordList().getByText("mettercela tutta")).toBeTruthy();
    await user.click(inList.getByRole("button", { name: "Toutes" }));

    await user.click(sheet.getByRole("button", { name: "Connus" }));
    expect(wordList().getByText("in bocca al lupo")).toBeTruthy();
    expect(wordList().queryByText("darsi da fare")).toBeNull();

    await user.click(sheet.getByRole("button", { name: /^Voir \d+ mot/ }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByRole("button", { name: "Filtres actifs" })).toBeTruthy();
  });

  it("finds a word without its stress mark or by its translation, and offers to add a missing one", async () => {
    const user = setup({ vue: "mots" });
    const search = screen.getByLabelText("Mot ou traduction");
    await user.type(search, "ВПРОЧЕМ");
    expect(wordList().getAllByRole("listitem")).toHaveLength(1);
    await user.clear(search);
    await user.type(search, "ailleurs");
    expect(wordList().getByText("впро́чем")).toBeTruthy();

    await user.clear(search);
    await user.type(search, "туман");
    expect(screen.getByText("Aucun mot dans cette sélection.")).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Ajouter « туман »" }));
    expect((screen.getByLabelText("Mot ou expression") as HTMLInputElement).value).toBe("туман");
  });

  it("opens its screens from the first one", async () => {
    const user = setup();
    await user.click(screen.getByRole("button", { name: /Chercher ou ajouter un mot/ }));
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Chercher un mot");
    expect(window.location.search).toBe("?vue=mots");
    await user.click(screen.getByRole("button", { name: "Mes mots" }));
    expect((await screen.findByRole("heading", { level: 1, name: "Mes mots" }))).toBeTruthy();
  });

  it("closes what was open over a screen when the phone goes back", async () => {
    const user = setup();
    await user.click(screen.getByRole("button", { name: /Chercher ou ajouter un mot/ }));
    await user.click(screen.getByRole("button", { name: "Filtrer" }));
    window.history.back();
    expect(await screen.findByRole("heading", { level: 1, name: "Mes mots" })).toBeTruthy();
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("goes back to the first screen when the page was opened on another one", async () => {
    window.history.replaceState(null, "", "/vocabulaire?vue=listes");
    const user = setup({ vue: "listes" });
    await user.click(screen.getByRole("button", { name: "Mes mots" }));
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Mes mots");
    expect(window.location.search).toBe("");
  });

  describe("lists", () => {
    it("takes the words of a paused list out of the review and the due count", async () => {
      const dueInList: VocabularyItem[] = ["a", "b"].map((id) => ({
        id: `due-${id}`,
        language: "it",
        term: `parola ${id}`,
        translation: id,
        status: "learning",
        review: { box: 0, dueOn: TODAY, lastReviewedOn: null, reviewCount: 0 },
        addedOn: TODAY,
        listId: "l1",
      }));
      const user = setup({ items: [...buildMockVocabulary(TODAY), ...dueInList], vue: "listes" });
      await user.click(list().getByText("Expressions du cours"));
      expect(list().getByRole("button", { name: /Réviser cette liste.*2 à revoir/ })).toBeTruthy();

      await user.click(list().getByRole("button", { name: /Mettre en pause/ }));
      expect(list().queryByRole("button", { name: /Réviser cette liste/ })).toBeNull();
      expect(list().getByText(/, en pause$/)).toBeTruthy();

      await user.click(list().getByRole("button", { name: "Réactiver" }));
      expect(list().getByRole("button", { name: /Réviser cette liste/ })).toBeTruthy();
    });

    it("reviews only the due words of one list", async () => {
      const due: VocabularyItem = {
        id: "due-a",
        language: "it",
        term: "parola a",
        translation: "a",
        status: "learning",
        review: { box: 0, dueOn: TODAY, lastReviewedOn: null, reviewCount: 0 },
        addedOn: TODAY,
        listId: "l1",
      };
      const user = setup({ items: [...buildMockVocabulary(TODAY), due], vue: "listes" });
      await user.click(list().getByText("Expressions du cours"));
      await user.click(list().getByRole("button", { name: /Réviser cette liste/ }));
      const review = within(screen.getByRole("dialog", { name: "Révision" }));
      expect(review.getByText("Italien · 1 sur 1")).toBeTruthy();
      expect(review.getByText("Liste : Expressions du cours")).toBeTruthy();
      await user.click(review.getByRole("button", { name: "Quitter la révision" }));
      expect(screen.queryByRole("dialog")).toBeNull();
    });

    it("creates a list and refuses a name that is taken", async () => {
      actions.createList.mockResolvedValueOnce({ ok: false, error: "Tu as déjà une liste de ce nom." });
      const user = setup({ persist: true, vue: "listes" });
      await user.click(screen.getByText("Créer une liste vide"));
      await user.type(screen.getByLabelText("Nom de la liste"), "Livre");
      await user.click(screen.getByRole("button", { name: "Créer la liste" }));
      expect(await screen.findByText("Tu as déjà une liste de ce nom.")).toBeTruthy();
      expect(actions.createList).toHaveBeenCalledWith({ language: "ru", name: "Livre" });

      actions.createList.mockResolvedValueOnce({ ok: true, data: { id: "l2", language: "ru", name: "Livre", active: true } });
      await user.click(screen.getByRole("button", { name: "Créer la liste" }));
      expect(await within(screen.getByRole("list", { name: "Mes listes" })).findByText("Livre")).toBeTruthy();
      expect((screen.getByText("Créer une liste vide").closest("details") as HTMLDetailsElement).open).toBe(false);
    });

    it("deletes a list and its words after a confirmation that states how many", async () => {
      actions.deleteList.mockResolvedValue({ ok: true, data: undefined });
      const user = setup({ persist: true, vue: "listes" });
      await user.click(list().getByText("Expressions du cours"));
      await user.click(list().getByRole("button", { name: "Supprimer la liste" }));
      expect(screen.getByText("Supprime aussi ses 2 mots")).toBeTruthy();
      expect(actions.deleteList).not.toHaveBeenCalled();

      await user.click(screen.getByRole("button", { name: /Confirmer la suppression de la liste/ }));
      expect(actions.deleteList).toHaveBeenCalledWith({ id: "l1" });
      expect(screen.queryByText("Expressions du cours")).toBeNull();
    });

    it("offers the lists of the chosen language when adding a word", async () => {
      const user = setup({ vue: "mots" });
      await user.click(screen.getByRole("button", { name: "Ajouter un mot" }));
      expect(screen.queryByLabelText("Liste (facultatif)")).toBeNull(); // Russian: no list
      await user.click(within(screen.getByRole("radiogroup", { name: "Langue" })).getByText("Italien"));
      const select = screen.getByLabelText("Liste (facultatif)");
      expect(within(select).getAllByRole("option").map((o) => o.textContent)).toEqual([
        "Aucune liste",
        "Expressions du cours",
      ]);
    });
  });

  describe("import", () => {
    async function paste(user: ReturnType<typeof userEvent.setup>, text: string) {
      await user.click(screen.getByRole("button", { name: "Importer des mots" }));
      await user.click(screen.getByLabelText("Mots à importer"));
      await user.paste(text);
      await user.click(screen.getByRole("button", { name: "Analyser" }));
    }

    it("asks for something to analyse", async () => {
      const user = setup({ vue: "listes" });
      await user.click(screen.getByRole("button", { name: "Importer des mots" }));
      await user.click(screen.getByRole("button", { name: "Analyser" }));
      expect((await screen.findByRole("alert")).textContent).toBe("Colle au moins un mot.");
    });

    it("previews the paste with the lines it could not read", async () => {
      const user = setup({ vue: "listes" });
      await paste(user, "# mon cours\nпривет ; salut\n ; sans mot\nпока ; au revoir ; Пока!\nПРИВЕТ ; encore\n");

      const errors = within(screen.getByRole("list", { name: "Lignes ignorées" }));
      expect(errors.getByText("Ligne 3 : le mot est vide")).toBeTruthy();
      expect(errors.getByText("Ligne 5 : doublon de la ligne 2")).toBeTruthy();

      const rows = within(screen.getByRole("list", { name: "Mots à importer" }));
      expect(rows.getAllByRole("listitem")).toHaveLength(2);
      expect((screen.getByLabelText("Traduction de привет") as HTMLInputElement).value).toBe("salut");
      expect((screen.getByLabelText("Exemple de пока") as HTMLInputElement).value).toBe("Пока!");
    });

    it("cannot save a kept word without translation, and saves in memory in the demo", async () => {
      const user = setup({ vue: "listes" });
      await paste(user, "привет ; salut\nпока\nдо свидания");

      const save = () => screen.getByRole("button", { name: /^Importer \d/ }) as HTMLButtonElement;
      expect(save().textContent).toBe("Importer 3 mots");
      expect(save().disabled).toBe(true);
      expect(screen.getByText("Il manque la traduction de 2 mots : complète-la ou décoche le mot.")).toBeTruthy();

      await user.type(screen.getByLabelText("Traduction de пока"), "au revoir");
      expect(save().disabled).toBe(true);
      await user.click(screen.getByRole("checkbox", { name: /до свидания/ })); // leave it out
      expect(save().textContent).toBe("Importer 2 mots");
      expect(save().disabled).toBe(false);

      await user.click(save());
      expect((await screen.findByRole("status")).textContent).toBe("2 mots ajoutés, 0 déjà présent");
      expect(actions.importWords).not.toHaveBeenCalled();

      await user.click(screen.getByRole("button", { name: "Voir mes listes" }));
      await user.click(screen.getByRole("button", { name: "Mes mots" }));
      await user.click(screen.getByRole("button", { name: /Chercher ou ajouter/ }));
      expect(wordList().getByText("привет")).toBeTruthy();
      expect(wordList().getByText("пока")).toBeTruthy();
      expect(wordList().queryByText("до свидания")).toBeNull();
    });

    it("leaves out the words the user already has", async () => {
      const user = setup({ vue: "listes" });
      await paste(user, "ВПРО́ЧЕМ ; cependant\nпривет ; salut");

      const rows = within(screen.getByRole("list", { name: "Mots à importer" }));
      expect(rows.getByText("déjà dans tes mots")).toBeTruthy();
      expect((rows.getByRole("checkbox", { name: /ВПРО́ЧЕМ/ }) as HTMLInputElement).checked).toBe(false);
      expect(screen.queryByLabelText("Traduction de ВПРО́ЧЕМ")).toBeNull();

      await user.click(screen.getByRole("button", { name: "Importer 1 mot" }));
      expect((await screen.findByRole("status")).textContent).toBe("1 mot ajouté, 1 déjà présent");
    });

    it("sends the words to a new list through the server and reports what it skipped", async () => {
      actions.importWords.mockResolvedValue({
        ok: true,
        data: {
          added: [],
          skipped: ["привет"],
          list: { id: "l9", language: "ru", name: "Cours", active: true },
        },
      });
      const user = setup({ vue: "listes", persist: true });
      await user.click(screen.getByRole("button", { name: "Importer des mots" }));
      await user.selectOptions(screen.getByRole("combobox", { name: "Liste" }), "Nouvelle liste…");
      await user.type(screen.getByLabelText("Nom de la nouvelle liste"), "Cours");
      await user.click(screen.getByLabelText("Mots à importer"));
      await user.paste("привет ; salut");
      await user.click(screen.getByRole("button", { name: "Analyser" }));
      await user.click(screen.getByRole("button", { name: "Importer 1 mot" }));

      expect(actions.importWords).toHaveBeenCalledWith({
        language: "ru",
        newListName: "Cours",
        entries: [{ term: "привет", translation: "salut", example: undefined }],
      });
      expect((await screen.findByRole("status")).textContent).toBe("0 mot ajouté, 1 déjà présent · liste « Cours »");
      await user.click(screen.getByRole("button", { name: "Voir mes listes" }));
      expect(within(screen.getByRole("list", { name: "Mes listes" })).getByText("Cours")).toBeTruthy(); // the new list shows up
    });

    it("refuses a new list name the user already has, before analysing", async () => {
      const user = setup({ vue: "listes" });
      await user.click(screen.getByRole("button", { name: "Importer des mots" }));
      await user.selectOptions(screen.getByRole("combobox", { name: "Liste" }), "Nouvelle liste…");
      await user.type(screen.getByLabelText("Nom de la nouvelle liste"), "Expressions du cours");
      await user.click(screen.getByLabelText("Mots à importer"));
      await user.paste("привет");
      await user.click(screen.getByRole("button", { name: "Analyser" }));
      expect((await screen.findByRole("alert")).textContent).toBe("Tu as déjà une liste de ce nom.");
    });

    describe("automatic translation", () => {
      it("is hidden when it is off", async () => {
        const user = setup({ vue: "listes", persist: true, canTranslate: false });
        await paste(user, "привет");
        expect(screen.queryByRole("button", { name: /Traduire/ })).toBeNull();
        expect(actions.translateWords).not.toHaveBeenCalled();
      });

      it("sends guests to create an account", async () => {
        const user = setup({ vue: "listes", persist: true, canTranslate: true, isGuest: true });
        await paste(user, "привет");
        expect(screen.queryByRole("button", { name: /Traduire/ })).toBeNull();
        expect(actions.translateWords).not.toHaveBeenCalled();
        const link = screen.getByRole("link", { name: "Crée ton compte" });
        expect(link.getAttribute("href")).toBe("/creer-mon-compte");
      });

      it("fills the missing translations and examples as soon as the paste is read, marked to be checked", async () => {
        actions.translateWords.mockResolvedValue({
          ok: true,
          data: {
            status: "ready",
            translations: [
              { term: "привет", translation: "salut", uncertain: false, example: "Привет, как дела? — Salut, ça va ?" },
              { term: "пака", translation: "au revoir", uncertain: true },
              { term: "спасибо", translation: "merci beaucoup", uncertain: false, example: "Спасибо за помощь. — Merci pour ton aide." },
            ],
          },
        });
        const user = setup({ vue: "listes", persist: true, canTranslate: true });
        await paste(user, "привет\nпака\nспасибо ; merci\nтуман");

        expect(actions.translateWords).toHaveBeenCalledWith({ language: "ru", terms: ["привет", "пака", "спасибо", "туман"] });
        expect((await screen.findByLabelText("Traduction de привет") as HTMLInputElement).value).toBe("salut");
        expect((screen.getByLabelText("Exemple de привет") as HTMLTextAreaElement).value).toBe("Привет, как дела? — Salut, ça va ?");
        expect((screen.getByLabelText("Exemple de спасибо") as HTMLTextAreaElement).value).toBe("Спасибо за помощь. — Merci pour ton aide.");
        expect(screen.getByText("à vérifier")).toBeTruthy();
        expect(screen.getByText("à vérifier · incertain")).toBeTruthy();
        expect(screen.getByText("1 mot sans suggestion : tape la traduction toi-même.")).toBeTruthy();
        // The user typed it: not marked, and not overwritten by the model.
        expect((screen.getByLabelText("Traduction de спасибо") as HTMLInputElement).value).toBe("merci");

        await user.type(screen.getByLabelText("Traduction de привет"), "!");
        expect(screen.queryByText("à vérifier")).toBeNull();
        expect(screen.getByText("à vérifier · incertain")).toBeTruthy();
      });

      it("explains when the day's quota is used up or the model is unavailable, and can be retried", async () => {
        const user = setup({ vue: "listes", persist: true, canTranslate: true });
        actions.translateWords.mockResolvedValueOnce({ ok: true, data: { status: "limit" } });
        await paste(user, "привет");
        expect((await screen.findByRole("status")).textContent).toMatch(/limite de 200 traductions/);

        actions.translateWords.mockResolvedValueOnce({ ok: true, data: { status: "unavailable" } });
        await user.click(screen.getByRole("button", { name: "Traduire et ajouter des exemples (1)" }));
        expect((await screen.findByRole("status")).textContent).toMatch(/indisponible/);
        expect((screen.getByLabelText("Traduction de привет") as HTMLInputElement).value).toBe("");
      });
    });
  });

  describe("review modes", () => {
    it("offers a mixed session and each mode", async () => {
      const user = setup();
      await startReview(user);
      await user.click(screen.getByRole("button", { name: "Mode" }));
      const modes = screen.getAllByRole("radio");
      expect(modes.map((o) => o.textContent)).toEqual(["Mélangé", "Cartes", "Traduire", "Écrire le mot", "Écouter", "Phrase à trou"]);
      expect(modes[0].getAttribute("aria-checked")).toBe("true");
    });

    it("grades a right typed translation as good and sends the mode", async () => {
      actions.reviewWord.mockResolvedValue({ ok: false, error: "x" });
      const user = setup({ persist: true });
      await startReview(user);
      await chooseMode(user, "Traduire");
      await user.type(screen.getByLabelText("Traduction en français"), "Du reste{Enter}");
      expect(screen.getByText("Juste.")).toBeTruthy();
      expect(screen.getByRole("button", { name: "Trop facile" })).toBeTruthy();
      await user.click(screen.getByRole("button", { name: "Continuer" }));
      expect(actions.reviewWord).toHaveBeenCalledWith(
        expect.objectContaining({ id: "v1", grade: "good", mode: "translate" }),
      );
    });

    it("lets the learner overrule a wrong answer", async () => {
      actions.reviewWord.mockResolvedValue({ ok: false, error: "x" });
      const user = setup({ persist: true });
      await startReview(user);
      await chooseMode(user, "Traduire");
      await user.type(screen.getByLabelText("Traduction en français"), "maison");
      await user.click(screen.getByRole("button", { name: "Vérifier" }));
      expect(screen.getByText("Ce n’est pas ça.")).toBeTruthy();
      await user.click(screen.getByRole("button", { name: "J’avais bon" }));
      expect(actions.reviewWord).toHaveBeenCalledWith(
        expect.objectContaining({ id: "v1", grade: "good", mode: "translate" }),
      );
    });

    it("grades a wrong answer as again when the learner continues", async () => {
      actions.reviewWord.mockResolvedValue({ ok: false, error: "x" });
      const user = setup({ persist: true });
      await startReview(user);
      await chooseMode(user, "Écrire le mot");
      await user.type(screen.getByLabelText("Ta réponse"), "autre");
      await user.click(screen.getByRole("button", { name: "Vérifier" }));
      await user.click(screen.getByRole("button", { name: "Continuer" }));
      expect(actions.reviewWord).toHaveBeenCalledWith(
        expect.objectContaining({ id: "v1", grade: "again", mode: "produce" }),
      );
    });

    it("shows the sentence with a blank for the cloze mode", async () => {
      const user = setup();
      await startReview(user);
      await chooseMode(user, "Phrase à trou");
      expect(screen.getByText(/＿＿＿, это уже совсем другая история\./)).toBeTruthy();
      expect(screen.getByText(/Indice : d.ailleurs/)).toBeTruthy();
    });

    it("falls back to translating when the device cannot read the word", async () => {
      const user = setup();
      await startReview(user);
      await chooseMode(user, "Écouter");
      expect(screen.getByLabelText("Traduction en français")).toBeTruthy();
    });
  });

  it("stops listening when nothing is heard, until the mode is picked again", async () => {
    vi.stubGlobal("speechSynthesis", {
      getVoices: () => [
        { lang: "ru-RU", localService: true },
        { lang: "it-IT", localService: true },
      ],
      cancel: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    });
    try {
      const user = setup();
      await startReview(user);
      await chooseMode(user, "Écouter");
      await user.click(screen.getByRole("button", { name: "Je n’entends rien" }));
      expect(screen.getByText(/Plus d’écoute pour cette session/)).toBeTruthy();
      expect(screen.queryByRole("button", { name: "Écouter" })).toBeNull();
      await chooseMode(user, "Écouter");
      expect(screen.getByRole("button", { name: "Écouter" })).toBeTruthy();
      expect(screen.queryByText(/Plus d’écoute pour cette session/)).toBeNull();
    } finally {
      cleanup();
      vi.unstubAllGlobals();
    }
  });

  describe("with persistence", () => {
    it("saves each review with the review count the user saw", async () => {
      actions.reviewWord.mockImplementation(async ({ id }) => ({ ok: false, error: `x${id}` }));
      const user = setup({ persist: true });
      await reviewCards(user);
      await user.click(screen.getByRole("button", { name: "Afficher la réponse" }));
      await user.click(screen.getByRole("button", { name: /^Bien/ }));
      expect(actions.reviewWord).toHaveBeenCalledWith(
        expect.objectContaining({ grade: "good", expectedReviewCount: expect.any(Number) }),
      );
    });

    it("reports a review the server refused", async () => {
      actions.reviewWord.mockResolvedValue({ ok: false, error: "déjà révisé" });
      const user = setup({ persist: true });
      await reviewCards(user);
      await user.click(screen.getByRole("button", { name: "Afficher la réponse" }));
      await user.click(screen.getByRole("button", { name: /^Bien/ }));
      expect((await screen.findByRole("alert")).textContent).toMatch(/déjà révisé/);
    });

    it("keeps the form open with the server message when a word already exists", async () => {
      actions.addWord.mockResolvedValue({ ok: false, error: "Ce mot est déjà dans ta liste." });
      const user = setup({ persist: true, vue: "mots" });
      await user.click(screen.getByRole("button", { name: "Ajouter un mot" }));
      await user.type(screen.getByLabelText("Mot ou expression"), "впрочем");
      await user.type(screen.getByLabelText("Traduction"), "cependant");
      await user.click(screen.getByRole("button", { name: "Ajouter à mes mots" }));
      expect(await screen.findByText("Ce mot est déjà dans ta liste.")).toBeTruthy();
      expect(screen.getByLabelText("Mot ou expression")).toBeTruthy();
    });

    it("rolls back 'known' when saving fails", async () => {
      actions.setWordStatus.mockResolvedValue({ ok: false, error: "Ce mot n’existe plus." });
      const user = setup({ persist: true, vue: "mots" });
      await user.click(wordList().getByText("впро́чем"));
      await user.click(screen.getByRole("button", { name: "Marquer comme connu" }));
      expect(await screen.findByText("Ce mot n’existe plus.")).toBeTruthy();
      expect(screen.getByRole("button", { name: "Marquer comme connu" })).toBeTruthy();
    });

    it("rolls back a pause the server refused", async () => {
      actions.updateList.mockResolvedValue({ ok: false, error: "Cette liste n’existe plus." });
      const user = setup({ persist: true, vue: "listes" });
      await user.click(list().getByText("Expressions du cours"));
      await user.click(list().getByRole("button", { name: /Mettre en pause/ }));
      expect(actions.updateList).toHaveBeenCalledWith({ id: "l1", active: false });
      expect(await screen.findByText("Cette liste n’existe plus.")).toBeTruthy();
      expect(list().queryByText(/, en pause$/)).toBeNull();
    });

    it("deletes a word after confirmation", async () => {
      actions.deleteWord.mockResolvedValue({ ok: true, data: undefined });
      const user = setup({ persist: true, vue: "mots" });
      const before = wordList().getAllByRole("listitem").length;
      await user.click(wordList().getAllByRole("button")[0]);
      await user.click(screen.getByRole("button", { name: "Supprimer ce mot" }));
      await user.click(screen.getByRole("button", { name: "Confirmer la suppression" }));
      expect(actions.deleteWord).toHaveBeenCalledTimes(1);
      expect(wordList().getAllByRole("listitem")).toHaveLength(before - 1);
    });
  });
});
