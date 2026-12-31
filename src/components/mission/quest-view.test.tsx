// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { buildMockMission } from "@/lib/data/mock/mission";
import { EMPTY_MISSION_PROGRESS, type MissionProgress } from "@/lib/schemas/mission";
import type { WritingFeedback } from "@/lib/schemas/writing-feedback";
import { UnrecognizedActionError } from "next/dist/client/components/unrecognized-action-error";
import { AppUpdateBanner } from "@/components/app-update/app-update-banner";
import { createFakeStorage } from "@/test/fake-storage";
import { QuestView } from "./quest-view";

const router = vi.hoisted(() => ({ push: vi.fn(), refresh: vi.fn() }));
const actions = vi.hoisted(() => ({
  setActivityDone: vi.fn(),
  answerQuestion: vi.fn(),
  saveExpression: vi.fn(),
  saveProduction: vi.fn(),
  requestWritingFeedback: vi.fn(),
  reportNoAccess: vi.fn(),
}));
vi.mock("@/app/actions/mission", () => actions);
const vocabularyActions = vi.hoisted(() => ({ reviewWord: vi.fn() }));
vi.mock("@/app/actions/vocabulary", () => vocabularyActions);
vi.mock("next/navigation", async (original) => ({ ...(await original<object>()), useRouter: () => router }));

/** Every read of the clock is a second later: the taps of a test are not double taps. */
let clock = 0;

beforeEach(() => {
  vi.stubGlobal("localStorage", createFakeStorage());
  vi.spyOn(Date, "now").mockImplementation(() => (clock += 1000));
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  vi.restoreAllMocks();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const FEEDBACK: WritingFeedback = {
  scores: {
    grammar: { score: 4, comment: "Solide." },
    vocabulary: { score: 3, comment: "Correct." },
    register: { score: 5, comment: "Très bien." },
    coherence: { score: 2, comment: "À structurer." },
  },
  corrections: [{ original: "Шум мешают", corrected: "Шум мешает", explanation: "Accord du verbe." }],
  strength: "Phrases claires.",
};
const LONG_TEXT = "Шум в городе мешает мне спать по ночам";

const session = buildMockMission("2026-10-13").sessions.find((s) => s.language === "ru")!;
/** Everything before the writing task is done: the quest opens on it. */
const AT_WRITING = ["ru-read", "ru-quiz", "ru-vocab"];

function open(progress: Partial<MissionProgress> = {}, props: Partial<Parameters<typeof QuestView>[0]> = {}) {
  return render(
    <QuestView session={session} progress={{ ...EMPTY_MISSION_PROGRESS, ...progress }} persist level="B2" today="2026-10-13" {...props} />,
  );
}
const button = (name: string | RegExp) => screen.getByRole("button", { name });
const title = () => screen.getByRole("heading", { level: 1 }).textContent;
const text = () => screen.getByLabelText("Ton texte") as HTMLTextAreaElement;

describe("QuestView", () => {
  it("goes through the whole quest one screen at a time, in the demo too", async () => {
    const user = userEvent.setup();
    open({}, { persist: false, nextQuest: { label: "Ta quête en italien", href: "/mission?langue=it" } });
    expect(title()).toBe("Avant de lire");
    await user.click(button("Continuer"));

    // One question per screen; nothing goes on without an answer.
    expect(title()).toBe(session.questions[0].prompt);
    expect(button("Continuer")).toHaveProperty("disabled", true);
    await user.click(button(session.questions[0].options[1]));
    expect(screen.getByText("Pas tout à fait.")).toBeTruthy();
    // Only the chosen and the right answers stay.
    expect(screen.queryByText(session.questions[0].options[2])).toBeNull();
    await user.click(button("Continuer"));
    await user.click(button(session.questions[1].options[1]));
    expect(screen.getByText("Oui, c’est ça.")).toBeTruthy();
    await user.click(button("Continuer"));
    await user.click(button(session.questions[2].options[1]));
    await user.click(button("Continuer"));

    expect(title()).toBe("Lis");
    expect(screen.getByRole("link", { name: /Ouvrir sur/ }).getAttribute("href")).toBe(session.content.url);
    await user.click(button("J’ai lu"));
    expect(title()).toBe("À retenir");
    await user.click(button("Continuer"));
    expect(title()).toBe("Réagis");
    await user.click(button("J’ai terminé"));

    expect(screen.getByText("Quête faite !")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Voir mon chemin" }).getAttribute("href")).toBe("/?langue=ru&avance=1");
    expect(screen.getByRole("link", { name: "Ta quête en italien" }).getAttribute("href")).toBe("/mission?langue=it");
    expect(actions.setActivityDone).not.toHaveBeenCalled();
  });

  describe("going back", () => {
    const back = "Étape précédente";

    it("finds the answers and the text as they were left, up to the first screen", async () => {
      const user = userEvent.setup();
      open({ answers: { "ru-session": { "ru-q1": 0, "ru-q2": 1, "ru-q3": 1 } }, completedActivityIds: AT_WRITING }, { persist: false });
      await user.type(text(), "Шум");
      await user.click(button("J’ai terminé"));
      await user.click(button(back));
      expect(text().value).toBe("Шум");
      for (const heading of ["À retenir", "Lis", session.questions[2].prompt]) {
        await user.click(button(back));
        expect(title()).toBe(heading);
      }
      expect(screen.getByText("Oui, c’est ça.")).toBeTruthy();
      for (let i = 0; i < 3; i++) await user.click(button(back));
      expect(title()).toBe("Avant de lire");
      expect(screen.queryByRole("button", { name: back })).toBeNull();
      expect(screen.getByRole("link", { name: "Quitter la quête" })).toBeTruthy();
    });

    it("keeps a correction that arrives while the learner is on another step, without asking twice", async () => {
      let finish: (result: unknown) => void = () => {};
      actions.requestWritingFeedback.mockReturnValue(new Promise((resolve) => (finish = resolve)));
      const user = userEvent.setup();
      open({ completedActivityIds: AT_WRITING, drafts: { "ru-session": LONG_TEXT } }, { canReviewWriting: true });
      await user.click(button("Terminer et obtenir une correction"));
      await user.click(button(back));
      await user.click(button("Continuer"));
      expect(button("Terminer et obtenir une correction")).toHaveProperty("disabled", true);
      await user.click(button(back));
      await act(async () => finish({ ok: true, data: { status: "ready", feedback: FEEDBACK, reviewedText: LONG_TEXT, attemptsLeft: 2 } }));
      await user.click(button("Continuer"));
      expect(screen.getByLabelText("Grammaire : 4 sur 5")).toBeTruthy();
    });

    it("stops a podcast, even one still loading, when its step is left", async () => {
      const pause = vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => {});
      const user = userEvent.setup();
      const content = { ...session.content, type: "podcast" as const, audioUrl: "https://example.org/episode.mp3" };
      open({ completedActivityIds: AT_WRITING }, { session: { ...session, content } });
      await user.click(button(back));
      await user.click(button(back));
      await user.click(button(/Écouter ici/));
      pause.mockClear();
      await user.click(button("J’ai écouté"));
      expect(document.querySelector("audio")).not.toBeNull();
      expect(pause).toHaveBeenCalled();
    });

    it("does not ask a word again after leaving the quiz in the middle", async () => {
      vocabularyActions.reviewWord.mockResolvedValue({ ok: true, data: {} });
      const recall = { id: "act-recall", kind: "recall" as const, title: "Quiz", estimatedMinutes: 3 };
      const word = (id: string, term: string, translation: string) => ({
        id, term, translation, language: "ru" as const, status: "learning" as const, addedOn: "2026-10-01",
        review: { box: 3, dueOn: "2026-10-13", lastReviewedOn: "2026-10-05", reviewCount: 3 },
      });
      const user = userEvent.setup();
      open({ completedActivityIds: AT_WRITING }, { session: { ...session, activities: [recall, ...session.activities] }, dueWords: [word("w1", "один", "un"), word("w2", "два", "deux")] });
      await user.type(screen.getByRole("textbox", { name: "Ta réponse" }), "один");
      await user.click(button("Vérifier"));
      await user.click(button("Continuer"));
      await user.click(button(back));
      await user.click(button("Continuer"));
      expect(title()).toBe("Tes mots");
      expect(screen.getByText("2 / 2")).toBeTruthy();
      expect(screen.getByText("deux")).toBeTruthy();
    });
  });

  it("does not count a step left for later: Leo stays where he is", async () => {
    const user = userEvent.setup();
    open({ completedActivityIds: AT_WRITING }, { persist: false });
    await user.click(button("Plus tard"));
    expect(screen.getByText("À tout à l’heure !")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Voir mon chemin" }).getAttribute("href")).toBe("/?langue=ru");
  });

  it("runs the word quiz and ticks its step once every word has an answer", async () => {
    actions.setActivityDone.mockResolvedValue({ ok: true });
    vocabularyActions.reviewWord.mockResolvedValue({ ok: true, data: {} });
    const recall = { id: "act-recall", kind: "recall" as const, title: "Quiz de vocabulaire", estimatedMinutes: 1 };
    const word = {
      id: "w1",
      language: "ru" as const,
      term: "parola",
      translation: "mot",
      status: "learning" as const,
      review: { box: 3, dueOn: "2026-10-13", lastReviewedOn: "2026-10-05", reviewCount: 3 },
      addedOn: "2026-10-01",
    };
    const user = userEvent.setup();
    open({ completedActivityIds: AT_WRITING }, { session: { ...session, activities: [recall, ...session.activities] }, dueWords: [word] });
    expect(title()).toBe("Tes mots");
    expect(button("Plus tard")).toBeTruthy();
    await user.type(screen.getByRole("textbox", { name: "Ta réponse" }), "parola");
    await user.click(button("Vérifier"));
    await user.click(button("Continuer"));
    expect(vocabularyActions.reviewWord).toHaveBeenCalledWith({ id: "w1", grade: "good", mode: "produce", expectedReviewCount: 3 });
    expect(actions.setActivityDone).toHaveBeenCalledWith({ activityId: "act-recall", done: true });
    expect(screen.queryByRole("button", { name: "Plus tard" })).toBeNull();
  });

  it("ticks a word quiz with no word due", async () => {
    actions.setActivityDone.mockResolvedValue({ ok: true });
    const recall = { id: "act-recall", kind: "recall" as const, title: "Quiz de vocabulaire", estimatedMinutes: 1 };
    open({ completedActivityIds: AT_WRITING }, { session: { ...session, activities: [recall, ...session.activities] } });
    expect(title()).toBe("Réagis");
    await waitFor(() => expect(actions.setActivityDone).toHaveBeenCalledWith({ activityId: "act-recall", done: true }));
  });

  it("does not tick it by opening the quest only", async () => {
    actions.setActivityDone.mockResolvedValue({ ok: true });
    const recall = { id: "act-recall", kind: "recall" as const, title: "Quiz de vocabulaire", estimatedMinutes: 1 };
    open({}, { session: { ...session, questions: [], activities: [recall, ...session.activities] } });
    expect(actions.setActivityDone).not.toHaveBeenCalled();
    await userEvent.setup().click(button("J’ai lu"));
    expect(actions.setActivityDone.mock.calls.map(([input]) => input.activityId)).toEqual(["act-recall", "ru-read"]);
  });

  it("counts words in the writing task, including Cyrillic", async () => {
    const user = userEvent.setup();
    open({ completedActivityIds: AT_WRITING }, { persist: false });
    await user.type(text(), "Шум в моём городе мешает спать");
    expect(screen.getByText("6 mots")).toBeTruthy();
  });

  it("starts from the saved progress", () => {
    open({ completedActivityIds: AT_WRITING, drafts: { "ru-session": "Bonjour" } }, { persist: false });
    expect(text().value).toBe("Bonjour");
    cleanup();
    open({ answers: { "ru-session": { "ru-q1": 0 } } }, { persist: false });
    expect(title()).toBe(session.questions[1].prompt);
  });

  it("says when the exercises were written without the AI, or by it", () => {
    open({}, { exerciseSource: "template" });
    expect(screen.getByText(/Exercices simplifiés/)).toBeTruthy();
    cleanup();
    open({ answers: { "ru-session": { "ru-q1": 0 } } }, { exerciseSource: "ai" });
    expect(screen.getByText(/Écrite par une IA/)).toBeTruthy();
  });

  describe("with persistence", () => {
    const mount = () => open({ completedActivityIds: AT_WRITING });

    it("saves steps, answers and expressions", async () => {
      actions.setActivityDone.mockResolvedValue({ ok: true, data: undefined });
      actions.answerQuestion.mockResolvedValue({ ok: true, data: undefined });
      actions.saveExpression.mockResolvedValue({ ok: true, data: undefined });
      const user = userEvent.setup();
      open({ answers: { "ru-session": { "ru-q1": 0, "ru-q2": 1 } } });
      await user.click(button(session.questions[2].options[1]));
      expect(actions.answerQuestion).toHaveBeenCalledWith({ sessionId: "ru-session", questionId: "ru-q3", selectedIndex: 1 });
      // Answered, the options are texts whose words can be touched.
      expect(button("значительной")).toBeTruthy();
      await user.click(button("Continuer"));
      expect(actions.setActivityDone).toHaveBeenLastCalledWith({ activityId: "ru-quiz", done: true });
      await user.click(button("J’ai lu"));
      expect(actions.setActivityDone).toHaveBeenLastCalledWith({ activityId: "ru-read", done: true });
      await user.click(button("Ajouter « в ра́зы » aux mots"));
      expect(actions.saveExpression).toHaveBeenCalledWith({ sessionId: "ru-session", expressionId: "ru-e2" });
      expect(button("« в ра́зы » est dans tes mots")).toHaveProperty("disabled", true);
    });

    it("takes back a step the server refused, says so, and asks for it again", async () => {
      actions.setActivityDone.mockResolvedValueOnce({ ok: false, error: "Hors ligne" });
      const user = userEvent.setup();
      open({ completedActivityIds: ["ru-quiz"] });
      await user.click(button("J’ai lu"));
      expect((await screen.findByRole("alert")).textContent).toMatch(/Hors ligne/);
      actions.setActivityDone.mockResolvedValue({ ok: true, data: undefined });
      await user.click(button("Continuer"));
      await user.click(button("J’ai terminé"));
      // The reading is still to do: the quest is not over.
      expect(screen.getByText("À tout à l’heure !")).toBeTruthy();
    });

    it("reads the path again when the last save ends after leaving, and says on the last screen when it failed", async () => {
      let finish: (result: { ok: boolean; error?: string }) => void = () => {};
      actions.setActivityDone.mockReturnValue(new Promise((resolve) => (finish = resolve)));
      const user = userEvent.setup();
      mount();
      await user.click(button("J’ai terminé"));
      const link = screen.getByRole("link", { name: "Voir mon chemin" });
      link.addEventListener("click", (event) => event.preventDefault());
      await user.click(link);
      expect(router.refresh).not.toHaveBeenCalled();
      await act(async () => finish({ ok: false, error: "Hors ligne" }));
      expect(router.refresh).toHaveBeenCalledOnce();
      expect(screen.getByRole("alert").textContent).toMatch(/Hors ligne/);
    });

    it("saves the written text shortly after the user stops typing", async () => {
      actions.saveProduction.mockResolvedValue({ ok: true, data: undefined });
      const user = userEvent.setup();
      mount();
      await user.type(text(), "Шум мешает");
      expect(await screen.findByText("Enregistré")).toBeTruthy();
      // One request for the whole burst of typing, with the full text.
      expect(actions.saveProduction).toHaveBeenCalledTimes(1);
      expect(actions.saveProduction).toHaveBeenCalledWith({ sessionId: "ru-session", body: "Шум мешает" });
    });

    it("says when the text could not be saved", async () => {
      actions.saveProduction.mockResolvedValue({ ok: false, error: "Hors ligne" });
      const user = userEvent.setup();
      mount();
      await user.type(text(), "abc");
      expect(await screen.findByText("Non enregistré")).toBeTruthy();
      expect((await screen.findByRole("alert")).textContent).toMatch(/Hors ligne/);
    });

    it("offers to reload after a deployment, and puts the unsaved text back on the next visit", async () => {
      actions.saveProduction.mockRejectedValue(new UnrecognizedActionError("Failed to find Server Action"));
      const user = userEvent.setup();
      mount();
      render(<AppUpdateBanner />);
      await user.type(text(), "Шум мешает");
      expect(await screen.findByText("Non enregistré")).toBeTruthy();
      expect(await screen.findByRole("button", { name: "Recharger" })).toBeTruthy();

      cleanup();
      actions.saveProduction.mockResolvedValue({ ok: true, data: undefined });
      mount();
      expect(text().value).toBe("Шум мешает");
      expect(await screen.findByText("Enregistré")).toBeTruthy();
      expect(actions.saveProduction).toHaveBeenLastCalledWith({ sessionId: "ru-session", body: "Шум мешает" });
      expect(localStorage.length).toBe(0);
    });

    it("saves again when the text goes back to the saved one during a save", async () => {
      let finish: (result: { ok: true; data: undefined }) => void = () => {};
      actions.saveProduction.mockReturnValueOnce(new Promise((resolve) => (finish = resolve)));
      actions.saveProduction.mockResolvedValue({ ok: true, data: undefined });
      mount();
      const textarea = text();
      fireEvent.change(textarea, { target: { value: "Шум" } });
      expect(await screen.findByText("Enregistrement…", {}, { timeout: 2_000 })).toBeTruthy();
      fireEvent.change(textarea, { target: { value: "" } });
      await act(async () => finish({ ok: true, data: undefined }));
      await waitFor(() => expect(actions.saveProduction).toHaveBeenCalledTimes(2), { timeout: 2_000 });
      expect(actions.saveProduction).toHaveBeenLastCalledWith({ sessionId: "ru-session", body: "" });
    });

    it.each([100, 2_000])("ends on « Enregistré » when two saves overlap (second one takes %i ms more)", async (delay) => {
      vi.useFakeTimers();
      const finish: ((result: { ok: true; data: undefined }) => void)[] = [];
      actions.saveProduction.mockImplementation(() => new Promise((resolve) => finish.push(resolve)));
      mount();
      const textarea = text();
      for (const value of ["A", "AB"]) {
        fireEvent.change(textarea, { target: { value } });
        await act(async () => vi.advanceTimersByTimeAsync(1_000));
      }
      await act(async () => finish[0]({ ok: true, data: undefined }));
      expect(screen.getByText("Enregistrement…")).toBeTruthy();
      await act(async () => vi.advanceTimersByTimeAsync(delay));
      await act(async () => finish[1]({ ok: true, data: undefined }));
      expect(screen.getByText("Enregistré")).toBeTruthy();
      expect(actions.saveProduction.mock.calls.map(([input]) => input.body)).toEqual(["A", "AB"]);
      expect(localStorage.length).toBe(0);
    });

    it("stops waiting for a save that never answers", async () => {
      vi.useFakeTimers();
      actions.saveProduction.mockReturnValue(new Promise(() => {}));
      mount();
      fireEvent.change(text(), { target: { value: "Шум" } });
      await act(async () => vi.advanceTimersByTimeAsync(1_000));
      expect(screen.getByText("Enregistrement…")).toBeTruthy();
      await act(async () => vi.advanceTimersByTimeAsync(15_000));
      expect(screen.getByText("Non enregistré")).toBeTruthy();
    });
  });

  describe("writing feedback", () => {
    const mount = (props: { canReviewWriting?: boolean; text?: string } = {}) =>
      open(
        { completedActivityIds: AT_WRITING, drafts: { "ru-session": props.text ?? "" } },
        { canReviewWriting: props.canReviewWriting ?? true },
      );
    const button = () => screen.getByRole("button", { name: /Terminer et obtenir une correction/ }) as HTMLButtonElement;

    it("has no review button when reviews are unavailable", () => {
      mount({ canReviewWriting: false });
      expect(screen.queryByRole("button", { name: /Terminer et obtenir une correction/ })).toBeNull();
    });

    it("disables the button below the minimum", () => {
      mount({ text: "Шум" });
      expect(button().disabled).toBe(true);
      expect(screen.getAllByText(/Écris au moins quelques phrases/).length).toBeGreaterThan(0);
    });

    it("asks for the review and shows it", async () => {
      actions.requestWritingFeedback.mockResolvedValue({
        ok: true,
        data: { status: "ready", feedback: FEEDBACK, reviewedText: LONG_TEXT, attemptsLeft: 2 },
      });
      const user = userEvent.setup();
      mount({ text: LONG_TEXT });
      expect(button().disabled).toBe(false);
      await user.click(button());
      expect(actions.requestWritingFeedback).toHaveBeenCalledWith({ sessionId: "ru-session", body: LONG_TEXT });
      expect(await screen.findByLabelText("Grammaire : 4 sur 5")).toBeTruthy();
      // The server ticks the writing step with the request: nothing is left for later.
      expect(screen.queryByRole("button", { name: "Plus tard" })).toBeNull();
      // Already reviewed: nothing more to ask until the text changes.
      expect(button().disabled).toBe(true);
      expect(screen.queryByText(/version précédente/)).toBeNull();
    });

    it("says the review is about an older version once the text changed", async () => {
      actions.requestWritingFeedback.mockResolvedValue({
        ok: true,
        data: { status: "ready", feedback: FEEDBACK, reviewedText: LONG_TEXT, attemptsLeft: 2 },
      });
      const user = userEvent.setup();
      mount({ text: LONG_TEXT });
      await user.click(button());
      await screen.findByLabelText("Grammaire : 4 sur 5");
      await user.type(text(), " !");
      expect(screen.getByText("Cette correction porte sur une version précédente de ton texte.")).toBeTruthy();
      expect(screen.getByRole("button", { name: "Corriger à nouveau (2 restantes)" })).toBeTruthy();
    });

    it("keeps the step ticked and stays neutral when the review is unavailable", async () => {
      actions.requestWritingFeedback.mockResolvedValue({ ok: true, data: { status: "unavailable", attemptsLeft: 2 } });
      const user = userEvent.setup();
      mount({ text: LONG_TEXT });
      await user.click(button());
      expect(await screen.findByText(/La correction n’est pas disponible pour l’instant/)).toBeTruthy();
      // The server ticks the writing step with the request: nothing is left for later.
      expect(screen.queryByRole("button", { name: "Plus tard" })).toBeNull();
      expect(button().disabled).toBe(false);
    });

    it("reports the attempts limit and blocks further requests", async () => {
      actions.requestWritingFeedback.mockResolvedValue({ ok: true, data: { status: "limit" } });
      const user = userEvent.setup();
      mount({ text: LONG_TEXT });
      await user.click(button());
      expect(await screen.findByText("Tu as utilisé les 3 corrections de ce texte.")).toBeTruthy();
      expect(button().disabled).toBe(true);
    });

    it("shows the error when the action fails", async () => {
      actions.requestWritingFeedback.mockResolvedValue({ ok: false, error: "Hors ligne" });
      const user = userEvent.setup();
      mount({ text: LONG_TEXT });
      await user.click(button());
      expect((await screen.findByRole("alert")).textContent).toMatch(/Hors ligne/);
    });
  });
});

describe("QuestView requested domain", () => {
  it("says so when the quest could not follow the domain asked for", () => {
    open({}, { requestedTopic: "sport" });
    expect(screen.getByText("Pas de contenu sport à ton niveau aujourd’hui : voici un autre sujet.")).toBeTruthy();
  });

  it("says nothing when the content has the domain, or when none was asked", () => {
    open({}, { requestedTopic: "sciences" });
    expect(screen.queryByText(/Pas de contenu/)).toBeNull();
    cleanup();
    open();
    expect(screen.queryByText(/Pas de contenu/)).toBeNull();
  });
});
